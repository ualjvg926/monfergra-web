// Pedidos del visitante. Convierte el carrito (sesión) en un pedido guardado en la BD.
const servicios = require('../modelos/servicioModelo');
const pedidos = require('../modelos/pedidoModelo');
const fotos = require('../almacen/fotos');
const ofertas = require('../modelos/ofertaModelo');
const { aplicarMejorOferta } = require('../logica/importes');
const { validar } = require('../validadores/pedido');
const { exito, fallo, invalido } = require('../respuestas');

const CAMPOS_PRESUPUESTO = ['localidad', 'descripcion'];
const CAMPOS_SOCORRISMO = ['direccion_piscina', 'fecha_inicio', 'fecha_fin', 'horario', 'observaciones'];

// POST /api/pedidos   { titular, domicilio, emailfactura, nif? }
exports.crear = async (req, res) => {
  const lineas = req.session.carrito || [];
  if (!lineas.length) return fallo(res, 'El carrito está vacío', 409);
  const { datos, errores } = validar(req.body);
  if (Object.keys(errores).length) return invalido(res, errores);

  // Se vacía el carrito ANTES de escribir, para que un doble envío no duplique el pedido
  req.session.carrito = [];
  try {
    const preparadas = [];
    for (const l of lineas) {
      const sv = await servicios.buscarPorId(l.servicio_id); // el importe se recalcula, no se fía de la sesión
      if (!sv) throw new Error(`Servicio ${l.servicio_id} ya no existe`);
      const campos = sv.tipo_solicitud === 'presupuesto' ? CAMPOS_PRESUPUESTO : CAMPOS_SOCORRISMO;
      // Importe y oferta se recalculan aquí, con las ofertas vigentes en este momento
      const { importe, oferta_id } = aplicarMejorOferta(sv.importe_fijo, await ofertas.activasDeServicio(sv.id));
      preparadas.push({
        linea_id: l.id, servicio_id: sv.id, tipo_solicitud: sv.tipo_solicitud, importe, oferta_id,
        datos: Object.fromEntries(campos.map((c) => [c, l[c]])), fotos: l.fotos || []
      });
    }
    const resultado = await pedidos.crear({
      visitante: { nombre: datos.titular, correo: datos.emailfactura, direccion: datos.domicilio,
                   nif: datos.nif, telefono: lineas[0].telefono },
      lineas: preparadas
    });
    for (const s of resultado.solicitudes) {
      if (s.fotos.length) await fotos.moverASolicitud(s.linea_id, s.id).catch(console.error);
    }
    req.session.pedidoId = resultado.pedido_id;
    exito(res, { pedido_id: resultado.pedido_id, estado: 'pendiente_pago', total: resultado.total,
                 total_solicitudes: resultado.solicitudes.length }, 201);
  } catch (e) {
    console.error(e);
    req.session.carrito = lineas; // se devuelve el carrito para poder reintentar
    fallo(res, 'No se pudo crear el pedido');
  }
};

// GET /api/pedidos/:id   (solo el visitante que lo creó en esta sesión)
exports.ver = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id !== req.session.pedidoId) return fallo(res, 'Pedido no encontrado', 404);
    const pedido = await pedidos.buscarPorId(id);
    if (!pedido) return fallo(res, 'Pedido no encontrado', 404);
    exito(res, pedido);
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el pedido'); }
};
