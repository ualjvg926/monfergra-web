// Carrito guardado en la sesión. Cada línea es una SOLICITUD (no hay precios de servicio):
// solo se guarda el importe fijo de reserva del servicio.
// Al confirmar, pedidoControlador pasa estas líneas a la BD.
const crypto = require('crypto');
const servicios = require('../modelos/servicioModelo');
// Cada tipo de solicitud tiene su validador (ver validadores/)
const VALIDADORES = {
  presupuesto: require('../validadores/solicitudPresupuesto').validar,
  socorrismo: require('../validadores/solicitudSocorrismo').validar
};
const fotos = require('../almacen/fotos');
const ofertas = require('../modelos/ofertaModelo');
const { aplicarMejorOferta } = require('../logica/importes');
const { recibirFotos } = require('../middleware/subida');
const { entero } = require('../validadores/comun');
const { enCola, recargar, guardar } = require('../logica/colaDeSesion');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

const MAX_FOTOS = 5, MAX_LINEAS = 20;
const recibir = recibirFotos(MAX_FOTOS);

// Lo que ve la Vista de una línea: sin datos internos (archivos, hora de aceptación), con el nº de fotos
const publica = ({ fotos: lista = [], privacidad_ms, ...resto }) => ({ ...resto, total_fotos: lista.length });

// Solo leer: así no se guarda una sesión a quien únicamente mira el carrito
const lineasDe = (req) => req.session.carrito || [];

exports.ver = (req, res) => {
  const lineas = lineasDe(req);
  exito(res, { lineas: lineas.map(publica), total_lineas: lineas.length });
};

exports.anadir = async (req, res) => {
  try {
    if (lineasDe(req).length >= MAX_LINEAS)
      return fallo(res, `El carrito admite como máximo ${MAX_LINEAS} solicitudes.`, 409);
    const servicioId = entero(req.body.servicio_id);
    const servicio = servicioId && await servicios.buscarPorId(servicioId);
    if (!servicio) return invalido(res, { servicio_id: 'Servicio no válido.' });
    const validar = VALIDADORES[servicio.tipo_solicitud];
    if (!validar) return invalido(res, { servicio_id: 'Este servicio no admite solicitudes.' });
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    // Si hay oferta activa para el servicio, el importe de reserva ya va descontado
    const { importe, oferta_id } = aplicarMejorOferta(servicio.importe_fijo, await ofertas.activasDeServicio(servicio.id));
    const linea = {
      id: crypto.randomBytes(6).toString('hex'),
      servicio_id: servicio.id,
      servicio: servicio.nombre,
      tipo_solicitud: servicio.tipo_solicitud,
      importe_original: servicio.importe_fijo,
      importe,
      oferta_id,
      ...datos,
      // Cuándo aceptó la privacidad (hora del servidor, nunca de la petición): va a solicitud.fecha_acepta_privacidad
      privacidad_ms: Date.now(),
      fotos: []
    };
    // En la cola de la sesión, sobre el carrito tal como está ahora (ver logica/colaDeSesion.js)
    await enCola(req.sessionID, async () => {
      await recargar(req);
      if (lineasDe(req).length >= MAX_LINEAS)
        return fallo(res, `El carrito admite como máximo ${MAX_LINEAS} solicitudes.`, 409);
      (req.session.carrito ||= []).push(linea);
      await guardar(req);
      exito(res, publica(linea), 201);
    });
  } catch (e) { registrar(e); fallo(res, 'No se pudo añadir al carrito'); }
};

exports.quitar = async (req, res) => {
  if (!lineasDe(req).some((l) => l.id === req.params.id)) return fallo(res, 'La solicitud no está en el carrito', 404);
  try {
    await enCola(req.sessionID, async () => {
      await recargar(req);
      const quitada = lineasDe(req).find((l) => l.id === req.params.id);
      if (!quitada) return fallo(res, 'La solicitud no está en el carrito', 404);
      req.session.carrito = lineasDe(req).filter((l) => l.id !== quitada.id);
      await guardar(req);
      await fotos.borrarLinea(quitada.id).catch(registrar); // ya fuera del carrito: sus fotos sobran
      exito(res, { total_lineas: req.session.carrito.length });
    });
  } catch (e) { registrar(e); fallo(res, 'No se pudo quitar la solicitud'); }
};

// POST /api/carrito/:id/fotos   multipart, campo 'fotos' (1 a 5 imágenes JPG, PNG o WebP, 5 MB cada una)
// Solo para solicitudes de presupuesto. Las fotos nuevas se suman a las que ya tenga (máx. 5).
exports.subirFotos = (req, res) => {
  const linea = lineasDe(req).find((l) => l.id === req.params.id);
  if (!linea) return fallo(res, 'La solicitud no está en el carrito', 404);
  if (linea.tipo_solicitud !== 'presupuesto')
    return invalido(res, { fotos: 'Este servicio no admite fotos.' });
  recibir(req, res, async (problema) => {
    try {
      if (problema) return invalido(res, { fotos: problema });
      const nuevas = req.files || [];
      if (!nuevas.length) return invalido(res, { fotos: 'Elige al menos una foto.' });
      if (linea.fotos.length + nuevas.length > MAX_FOTOS)
        return invalido(res, { fotos: `Puedes adjuntar como máximo ${MAX_FOTOS} fotos.` });
      if (nuevas.some((f) => !fotos.tipoReal(f.buffer)))
        return invalido(res, { fotos: 'Solo se admiten imágenes JPG, PNG o WebP.' });
      // Las fotos se apuntan en la cola de la sesión: dos subidas a la vez desde el mismo navegador leían el
      // mismo carrito y la última en guardarse borraba las fotos de la otra. Ahora cada una relee el carrito.
      await enCola(req.sessionID, async () => {
        await recargar(req);
        const actual = lineasDe(req).find((l) => l.id === req.params.id);
        if (!actual) return fallo(res, 'La solicitud no está en el carrito', 404);
        if (actual.fotos.length + nuevas.length > MAX_FOTOS)
          return invalido(res, { fotos: `Puedes adjuntar como máximo ${MAX_FOTOS} fotos.` });
        for (const f of nuevas) {
          const orden = actual.fotos.length + 1;
          const { archivo } = await fotos.guardar(actual.id, f.buffer, orden);
          actual.fotos.push({ orden, archivo });
        }
        await guardar(req);
        exito(res, { id: actual.id, total_fotos: actual.fotos.length }, 201);
      });
    } catch (e) { registrar(e); fallo(res, 'No se pudieron guardar las fotos'); }
  });
};
