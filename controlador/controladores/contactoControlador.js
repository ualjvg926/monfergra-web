const contactos = require('../modelos/contactoModelo');
const { avisarEquipo } = require('../logica/correo');
const { validar } = require('../validadores/contacto');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');
const ESTADOS = ['pendiente', 'respondido'];

// POST /api/contacto   { nombre, contacto, mensaje }
exports.crear = async (req, res) => {
  try {
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const id = await contactos.crear({ ...datos, clienteId: req.session.usuario?.rol === 'cliente' ? req.session.usuario.id : null });
    req.session.haEnviado = true; // la sesión se conserva para el freno anti-spam
    avisarEquipo({ // solo si hay CORREO_AVISOS; no espera ni falla
      tipo: 'aviso_admin',
      asunto: `Mensaje nuevo de ${datos.nombre}`,
      texto: `Mensaje de contacto nº ${id}
Nombre: ${datos.nombre}
Contacto: ${datos.contacto}

${datos.mensaje}
`
    });
    exito(res, { id }, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo enviar el mensaje'); }
};

// GET /api/admin/contactos?estado=pendiente
exports.adminListar = async (req, res) => {
  try {
    const estado = req.query.estado || 'pendiente';
    if (!ESTADOS.includes(estado)) return invalido(res, { estado: 'Estado no válido.' });
    exito(res, await contactos.listarPorEstado(estado));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer los mensajes'); }
};

// PATCH /api/admin/contactos/:id/respondido
exports.adminRespondido = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return fallo(res, 'Mensaje no encontrado', 404);
    const actual = await contactos.buscarPorId(id);
    if (!actual) return fallo(res, 'Mensaje no encontrado', 404);
    const r = await contactos.marcarRespondido(id, req.session.usuario.id);
    if (!r) return fallo(res, 'El mensaje ya estaba respondido', 409);
    exito(res, r);
  } catch (e) { registrar(e); fallo(res, 'No se pudo actualizar el mensaje'); }
};
