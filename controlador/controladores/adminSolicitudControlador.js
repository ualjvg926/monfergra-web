const solicitudes = require('../modelos/solicitudModelo');
const almacen = require('../almacen/fotos');
const documentos = require('./documentoControlador');
const { validar } = require('../validadores/confirmarCita');
const { entero } = require('../validadores/comun');
const { exito, fallo, invalido } = require('../respuestas');

const ESTADOS = ['pendiente', 'confirmada', 'rechazada', 'completada'];

// La Vista recibe una URL por foto; la ruta del archivo en disco no sale del servidor
const publica = (s) => ({ ...s,
  fotos: s.fotos.map(({ orden }) => ({ orden, url: `/api/admin/solicitudes/${s.id}/fotos/${orden}` })) });
exports.publica = publica;

// GET /api/admin/solicitudes?estado=pendiente&q=texto   (q: nº, nombre, correo, teléfono o localidad)
exports.listar = async (req, res) => {
  try {
    const estado = req.query.estado || 'pendiente';
    if (!ESTADOS.includes(estado)) return invalido(res, { estado: 'Estado no válido.' });
    const filas = await solicitudes.listarPorEstado(estado, String(req.query.q ?? '').trim().slice(0, 100));
    exito(res, filas.map(publica));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer las solicitudes'); }
};

// GET /api/admin/solicitudes/:id/fotos/:orden   -> la imagen (solo administrador)
exports.foto = async (req, res) => {
  const noEsta = () => fallo(res, 'Foto no encontrada', 404);
  try {
    const id = entero(req.params.id), orden = entero(req.params.orden);
    const ruta = id && orden && await solicitudes.rutaFoto(id, orden);
    if (!ruta || !almacen.esFotoDeSolicitud(ruta)) return noEsta();
    res.sendFile(ruta, { root: almacen.RAIZ }, (err) => { if (err && !res.headersSent) noEsta(); });
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer la foto'); }
};

// PATCH /api/admin/solicitudes/:id/confirmar   { fecha_hora }
exports.confirmar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id) return fallo(res, 'Solicitud no encontrada', 404);
    const actual = await solicitudes.buscarPorId(id);
    if (!actual) return fallo(res, 'Solicitud no encontrada', 404);
    if (actual.estado !== 'pendiente') return fallo(res, 'La solicitud ya no está pendiente', 409);

    // La cita (fecha y hora de visita) solo existe en las solicitudes de presupuesto
    let fechaHora = null;
    if (actual.tipo_solicitud === 'presupuesto') {
      const v = validar(req.body);
      if (Object.keys(v.errores).length) return invalido(res, v.errores);
      fechaHora = v.fechaHora;
    }
    const resultado = await solicitudes.confirmar(id, req.session.usuario.id, fechaHora);
    if (!resultado) return fallo(res, 'La solicitud ya no está pendiente', 409);
    // Documento PDF de confirmación y correo al cliente. Si fallan, la solicitud ya está confirmada y no se
    // deshace: el documento se emite al pedirlo (GET /api/admin/solicitudes/:id/documento).
    await documentos.alConfirmar(id).catch(console.error);
    exito(res, publica(resultado));
  } catch (e) { console.error(e); fallo(res, 'No se pudo confirmar la solicitud'); }
};

// PATCH /api/admin/solicitudes/:id/rechazar   (solo si está pendiente)
// No devuelve el dinero: la devolución del pago se gestiona fuera (o con la pasarela real, cuando exista).
exports.rechazar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !await solicitudes.buscarPorId(id)) return fallo(res, 'Solicitud no encontrada', 404);
    const resultado = await solicitudes.cambiarEstado(id, 'pendiente', 'rechazada');
    if (!resultado) return fallo(res, 'La solicitud ya no está pendiente', 409);
    documentos.alRechazar(resultado);
    exito(res, publica(resultado));
  } catch (e) { console.error(e); fallo(res, 'No se pudo rechazar la solicitud'); }
};

// PATCH /api/admin/solicitudes/:id/completar   (solo si está confirmada: el servicio ya se ha prestado)
exports.completar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !await solicitudes.buscarPorId(id)) return fallo(res, 'Solicitud no encontrada', 404);
    const resultado = await solicitudes.cambiarEstado(id, 'confirmada', 'completada');
    if (!resultado) return fallo(res, 'Solo se puede completar una solicitud confirmada', 409);
    exito(res, publica(resultado));
  } catch (e) { console.error(e); fallo(res, 'No se pudo completar la solicitud'); }
};
