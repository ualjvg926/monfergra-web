const solicitudes = require('../modelos/solicitudModelo');
const { validar } = require('../validadores/confirmarCita');
const { exito, fallo, invalido } = require('../respuestas');

const ESTADOS = ['pendiente', 'confirmada', 'rechazada', 'completada'];

// GET /api/admin/solicitudes?estado=pendiente&q=texto   (q: nº, nombre, correo, teléfono o localidad)
exports.listar = async (req, res) => {
  try {
    const estado = req.query.estado || 'pendiente';
    if (!ESTADOS.includes(estado)) return invalido(res, { estado: 'Estado no válido.' });
    exito(res, await solicitudes.listarPorEstado(estado, String(req.query.q ?? '').trim().slice(0, 100)));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer las solicitudes'); }
};

// PATCH /api/admin/solicitudes/:id/confirmar   { fecha_hora }
exports.confirmar = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return fallo(res, 'Solicitud no encontrada', 404);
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
    // Pendiente: enviar correo de confirmación al cliente (valor añadido "correos")
    exito(res, resultado);
  } catch (e) { console.error(e); fallo(res, 'No se pudo confirmar la solicitud'); }
};
