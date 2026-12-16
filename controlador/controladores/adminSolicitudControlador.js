const solicitudes = require('../modelos/solicitudModelo');
const almacen = require('../almacen/fotos');
const documentos = require('./documentoControlador');
const { validar } = require('../validadores/confirmarCita');
const { entero } = require('../validadores/comun');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

const ESTADOS = ['pendiente', 'confirmada', 'rechazada', 'completada'];
const PEDIDO_CANCELADO = 'El pedido está cancelado porque no se pagó a tiempo: sus solicitudes ya no se gestionan.';

// La Vista recibe una URL por foto; la ruta del archivo en disco no sale del servidor
const publica = (s) => ({ ...s,
  fotos: s.fotos.map(({ orden }) => ({ orden, url: `/api/admin/solicitudes/${s.id}/fotos/${orden}` })) });
exports.publica = publica;

// GET /api/admin/solicitudes?estado=pendiente&q=texto   (q: nº, nombre, correo, teléfono o localidad)
// Salen también las de pedidos sin pagar, con su pedido_estado: la Vista las marca «Sin pagar» y no deja
// confirmarlas. Las de pedidos cancelados (sin pagar a los 7 días) ya no salen.
exports.listar = async (req, res) => {
  try {
    const estado = req.query.estado || 'pendiente';
    if (!ESTADOS.includes(estado)) return invalido(res, { estado: 'Estado no válido.' });
    const filas = await solicitudes.listarPorEstado(estado, String(req.query.q ?? '').trim().slice(0, 100));
    exito(res, filas.map(publica));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer las solicitudes'); }
};

// GET /api/admin/solicitudes/:id/fotos/:orden   -> la imagen (solo administrador)
exports.foto = async (req, res) => {
  const noEsta = () => fallo(res, 'Foto no encontrada', 404);
  try {
    const id = entero(req.params.id), orden = entero(req.params.orden);
    const ruta = id && orden && await solicitudes.rutaFoto(id, orden);
    if (!ruta || !almacen.esFotoDeSolicitud(ruta)) return noEsta();
    res.sendFile(ruta, { root: almacen.RAIZ }, (err) => { if (err && !res.headersSent) noEsta(); });
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer la foto'); }
};

// PATCH /api/admin/solicitudes/:id/confirmar   { fecha_hora }
exports.confirmar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id) return fallo(res, 'Solicitud no encontrada', 404);
    const actual = await solicitudes.buscarPorId(id);
    if (!actual) return fallo(res, 'Solicitud no encontrada', 404);
    if (actual.estado !== 'pendiente') return fallo(res, 'La solicitud ya no está pendiente', 409);
    // Solo se confirma lo cobrado: la reserva se paga al hacer el pedido
    if (actual.pedido_estado === 'cancelado') return fallo(res, PEDIDO_CANCELADO, 409);
    if (actual.pedido_estado !== 'pagado')
      return fallo(res, 'El pedido aún no está pagado. Se podrá confirmar cuando se pague.', 409);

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
    await documentos.alConfirmar(id).catch(registrar);
    exito(res, publica(resultado));
  } catch (e) { registrar(e); fallo(res, 'No se pudo confirmar la solicitud'); }
};

// PATCH /api/admin/solicitudes/:id/rechazar   (solo si está pendiente; también si el pedido aún no está pagado)
// No devuelve el dinero: la devolución del pago se gestiona fuera (o con la pasarela real, cuando exista).
exports.rechazar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const actual = id && await solicitudes.buscarPorId(id);
    if (!actual) return fallo(res, 'Solicitud no encontrada', 404);
    if (actual.pedido_estado === 'cancelado') return fallo(res, PEDIDO_CANCELADO, 409);
    const resultado = await solicitudes.rechazar(id, req.session.usuario.id);
    if (!resultado) return fallo(res, 'La solicitud ya no está pendiente', 409);
    documentos.alRechazar(resultado);
    exito(res, publica(resultado));
  } catch (e) { registrar(e); fallo(res, 'No se pudo rechazar la solicitud'); }
};

// Solo registra la devolución ya realizada fuera de la web. El justificante conserva el cobro.
exports.devolver = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const resultado = id && await solicitudes.devolver(id, req.session.usuario.id);
    if (resultado) return exito(res, publica(resultado));
    // Leer después del UPDATE para distinguir el conflicto incluso con dos peticiones simultáneas.
    const actual = id && await solicitudes.buscarPorId(id);
    if (!actual) return fallo(res, 'Solicitud no encontrada', 404);
    if (actual.devuelta_en) return fallo(res, 'La solicitud ya consta como devuelta', 409);
    return fallo(res, 'Solo se puede devolver una solicitud rechazada y cobrada', 409);
  } catch (e) { registrar(e); fallo(res, 'No se pudo anotar la devolución'); }
};

// PATCH /api/admin/solicitudes/:id/completar   (solo si está confirmada: el servicio ya se ha prestado)
exports.completar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !await solicitudes.buscarPorId(id)) return fallo(res, 'Solicitud no encontrada', 404);
    const resultado = await solicitudes.completar(id, req.session.usuario.id);
    if (!resultado) return fallo(res, 'Solo se puede completar una solicitud confirmada', 409);
    exito(res, publica(resultado));
  } catch (e) { registrar(e); fallo(res, 'No se pudo completar la solicitud'); }
};
