// Pedidos del visitante. Convierte el carrito (sesión) en un pedido guardado en la BD.
const servicios = require('../modelos/servicioModelo');
const pedidos = require('../modelos/pedidoModelo');
const fotos = require('../almacen/fotos');
const ofertas = require('../modelos/ofertaModelo');
const { aplicarMejorOferta } = require('../logica/importes');
const { validar } = require('../validadores/pedido');
const { entero } = require('../validadores/comun');
const { enCola, recargar, guardar } = require('../logica/colaDeSesion');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

const CAMPOS_PRESUPUESTO = ['localidad', 'descripcion'];
const CAMPOS_SOCORRISMO = ['direccion_piscina', 'fecha_inicio', 'fecha_fin', 'horario', 'observaciones'];
const MAX_PEDIDOS_EN_SESION = 20;

// Sesiones con un pedido creándose ahora mismo: un segundo envío simultáneo no crea otro
const creando = new Set();

// Pedidos de esta sesión (los que ha hecho este navegador). Las sesiones anteriores al cambio
// guardaban un solo número en pedidoId.
const idsDeSesion = (req) => req.session.pedidos || (req.session.pedidoId ? [req.session.pedidoId] : []);
const clienteDe = (req) => (req.session.usuario?.rol === 'cliente' ? req.session.usuario : null);

// El pedido si es de quien pregunta: de su sesión o, si es cliente, de su cuenta. Si no, null.
async function pedidoPropio(req, id) {
  if (!id) return null;
  const pedido = await pedidos.buscarPorId(id);
  if (!pedido) return null;
  const cliente = clienteDe(req);
  return idsDeSesion(req).includes(id) || (cliente && pedido.visitante_id === cliente.visitante_id) ? pedido : null;
}
exports.pedidoPropio = pedidoPropio;

// Las fotos pendientes se borran a las 24 h. Si falta alguna se quita de su línea y se devuelve true
async function quitarFotosPerdidas(lineas) {
  let falta = false;
  for (const l of lineas) {
    const quedan = await fotos.existentes(l.id, l.fotos || []);
    if (quedan.length === (l.fotos || []).length) continue;
    l.fotos = quedan.map((f, i) => ({ ...f, orden: i + 1 }));
    falta = true;
  }
  return falta;
}

// El importe y la oferta se recalculan aquí, con lo vigente en este momento (no se fía de la sesión)
async function prepararLineas(lineas) {
  const preparadas = [];
  for (const l of lineas) {
    const sv = await servicios.buscarPorId(l.servicio_id);
    if (!sv) throw new Error(`Servicio ${l.servicio_id} ya no existe`);
    const campos = sv.tipo_solicitud === 'presupuesto' ? CAMPOS_PRESUPUESTO : CAMPOS_SOCORRISMO;
    const { importe, oferta_id } = aplicarMejorOferta(sv.importe_fijo, await ofertas.activasDeServicio(sv.id));
    preparadas.push({
      linea_id: l.id, servicio_id: sv.id, tipo_solicitud: sv.tipo_solicitud, importe, oferta_id,
      contacto: { nombre: l.nombre, correo: l.correo, telefono: l.telefono },
      datos: Object.fromEntries(campos.map((c) => [c, l[c]])), fotos: l.fotos || [],
      privacidad_ms: l.privacidad_ms ?? null
    });
  }
  return preparadas;
}

// POST /api/pedidos   { titular, domicilio, emailfactura, nif?, condiciones }
// Los datos de facturación se guardan en el pedido; la ficha de un cliente con cuenta no cambia (C4).
exports.crear = async (req, res) => {
  if (!(req.session.carrito || []).length) return fallo(res, 'El carrito está vacío', 409);
  const { datos, errores } = validar(req.body);
  if (Object.keys(errores).length) return invalido(res, errores);

  const sesion = req.sessionID;
  if (creando.has(sesion)) return fallo(res, 'Tu pedido ya se está creando. Espera un momento.', 409);
  creando.add(sesion);
  try {
    // En la cola de la sesión: mientras se crea el pedido no se cuela a medias ninguna subida de fotos ni
    // otro cambio del carrito (ver logica/colaDeSesion.js)
    await enCola(sesion, async () => {
      await recargar(req); // otra petición puede haber cambiado el carrito mientras tanto
      const lineas = req.session.carrito || [];
      if (!lineas.length) return fallo(res, 'El carrito está vacío', 409);
      if (await quitarFotosPerdidas(lineas)) {
        await guardar(req);
        return fallo(res, 'Algunas fotos ya no están disponibles. Vuelve a adjuntarlas antes de confirmar.', 409);
      }
      const resultado = await pedidos.crear({
        visitante: { nombre: datos.titular, correo: datos.emailfactura, direccion: datos.domicilio,
                     nif: datos.nif, telefono: lineas[0].telefono },
        visitanteId: clienteDe(req)?.visitante_id || null,
        condiciones: datos.condiciones,
        lineas: await prepararLineas(lineas)
      });
      for (const s of resultado.solicitudes) {
        if (s.fotos.length) await fotos.moverASolicitud(s.linea_id, s.id).catch(registrar);
      }
      // El pedido ya existe: del carrito se quitan solo sus líneas, y se guarda antes de soltar el bloqueo
      const pedidas = new Set(lineas.map((l) => l.id));
      await recargar(req).catch(registrar);
      req.session.carrito = (req.session.carrito || []).filter((l) => !pedidas.has(l.id));
      req.session.pedidos = [...idsDeSesion(req), resultado.pedido_id].slice(-MAX_PEDIDOS_EN_SESION);
      delete req.session.pedidoId;
      await guardar(req).catch(registrar);
      exito(res, { pedido_id: resultado.pedido_id, estado: 'pendiente_pago', total: resultado.total,
                   total_solicitudes: resultado.solicitudes.length }, 201);
    });
  } catch (e) {
    registrar(e); // el carrito no se ha tocado: se puede reintentar
    fallo(res, 'No se pudo crear el pedido');
  } finally {
    creando.delete(sesion);
  }
};

// GET /api/pedidos   los pedidos de esta sesión y, si es cliente, los de su cuenta (más recientes primero)
exports.listar = async (req, res) => {
  try {
    const cliente = clienteDe(req);
    const propios = new Map((await pedidos.listarPorIds(idsDeSesion(req))).map((p) => [p.id, p]));
    if (cliente) for (const p of await pedidos.listarDeVisitante(cliente.visitante_id)) propios.set(p.id, p);
    exito(res, [...propios.values()].sort((a, b) => b.id - a.id).map(({ visitante_id, ...resto }) => resto));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer los pedidos'); }
};

// GET /api/pedidos/:id   (solo quien lo creó: su sesión o su cuenta de cliente)
exports.ver = async (req, res) => {
  try {
    const pedido = await pedidoPropio(req, entero(req.params.id));
    if (!pedido) return fallo(res, 'Pedido no encontrado', 404);
    const { visitante_id, ...visible } = pedido;
    exito(res, visible);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el pedido'); }
};
