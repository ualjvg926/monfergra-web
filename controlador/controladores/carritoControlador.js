// Carrito guardado en la sesión. Cada línea es una SOLICITUD (no hay precios de servicio):
// solo se guarda el importe fijo de reserva del servicio.
// Cuando exista el modelo de pedido, "confirmar" pasará estas líneas a la BD.
const servicios = require('../modelos/servicioModelo');
// Cada tipo de solicitud tiene su validador (ver validadores/)
const VALIDADORES = {
  presupuesto: require('../validadores/solicitudPresupuesto').validar,
  socorrismo: require('../validadores/solicitudSocorrismo').validar
};
const fotos = require('../almacen/fotos');
const ofertas = require('../modelos/ofertaModelo');
const { aplicarMejorOferta } = require('../logica/importes');
const { exito, fallo, invalido } = require('../respuestas');

const MAX_FOTOS = 5, MAX_BYTES = 5 * 1024 * 1024;
// multer se carga al usarlo: si no está instalado (npm install pendiente) solo fallan las fotos
let subidaCache = null;
function subida() {
  if (!subidaCache) {
    const multer = require('multer');
    subidaCache = multer({ storage: multer.memoryStorage(),
      limits: { fileSize: MAX_BYTES, files: MAX_FOTOS } }).array('fotos', MAX_FOTOS);
  }
  return subidaCache;
}

// Lo que ve la Vista de una línea: sin datos internos de archivos, con el nº de fotos
const publica = ({ fotos: lista = [], ...resto }) => ({ ...resto, total_fotos: lista.length });

const carrito = (req) => (req.session.carrito ||= []);

exports.ver = (req, res) => {
  const lineas = carrito(req);
  exito(res, { lineas: lineas.map(publica), total_lineas: lineas.length });
};

exports.anadir = async (req, res) => {
  try {
    const servicio = await servicios.buscarPorId(Number(req.body.servicio_id));
    if (!servicio) return invalido(res, { servicio_id: 'Servicio no válido.' });
    const validar = VALIDADORES[servicio.tipo_solicitud];
    if (!validar) return invalido(res, { servicio_id: 'Este servicio no admite solicitudes.' });
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    // Si hay oferta activa para el servicio, el importe de reserva ya va descontado
    const { importe, oferta_id } = aplicarMejorOferta(servicio.importe_fijo, await ofertas.activasDeServicio(servicio.id));
    const linea = {
      id: require('crypto').randomBytes(6).toString('hex'),
      servicio_id: servicio.id,
      servicio: servicio.nombre,
      tipo_solicitud: servicio.tipo_solicitud,
      importe_original: servicio.importe_fijo,
      importe,
      oferta_id,
      ...datos,
      fotos: []
    };
    carrito(req).push(linea);
    exito(res, publica(linea), 201);
  } catch (e) { console.error(e); fallo(res, 'No se pudo añadir al carrito'); }
};

exports.quitar = async (req, res) => {
  const antes = carrito(req).length;
  const quitada = carrito(req).find((l) => l.id === req.params.id);
  if (quitada) await fotos.borrarLinea(quitada.id).catch(console.error);
  req.session.carrito = carrito(req).filter((l) => l.id !== req.params.id);
  if (req.session.carrito.length === antes) return fallo(res, 'La solicitud no está en el carrito', 404);
  exito(res, { total_lineas: req.session.carrito.length });
};

// POST /api/carrito/:id/fotos   multipart, campo 'fotos' (1 a 5 imágenes JPG, PNG o WebP, 5 MB cada una)
// Solo para solicitudes de presupuesto. Las fotos nuevas se suman a las que ya tenga (máx. 5).
exports.subirFotos = (req, res) => {
  const linea = carrito(req).find((l) => l.id === req.params.id);
  if (!linea) return fallo(res, 'La solicitud no está en el carrito', 404);
  if (linea.tipo_solicitud !== 'presupuesto')
    return invalido(res, { fotos: 'Este servicio no admite fotos.' });
  let middleware;
  try { middleware = subida(); }
  catch { return fallo(res, 'La subida de fotos no está disponible: falta ejecutar npm install', 503); }
  middleware(req, res, async (err) => {
    try {
      if (err) {
        const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'Cada foto puede pesar como máximo 5 MB.'
          : `Puedes adjuntar como máximo ${MAX_FOTOS} fotos.`;
        return invalido(res, { fotos: mensaje });
      }
      const nuevas = req.files || [];
      if (!nuevas.length) return invalido(res, { fotos: 'Elige al menos una foto.' });
      if (linea.fotos.length + nuevas.length > MAX_FOTOS)
        return invalido(res, { fotos: `Puedes adjuntar como máximo ${MAX_FOTOS} fotos.` });
      if (nuevas.some((f) => !fotos.tipoReal(f.buffer)))
        return invalido(res, { fotos: 'Solo se admiten imágenes JPG, PNG o WebP.' });
      for (const f of nuevas) {
        const orden = linea.fotos.length + 1;
        const { archivo } = await fotos.guardar(linea.id, f.buffer, orden);
        linea.fotos.push({ orden, archivo });
      }
      exito(res, { id: linea.id, total_fotos: linea.fotos.length }, 201);
    } catch (e) { console.error(e); fallo(res, 'No se pudieron guardar las fotos'); }
  });
};
