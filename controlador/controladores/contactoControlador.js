const contactos = require('../modelos/contactoModelo');
const { validar } = require('../validadores/contacto');
const { exito, fallo, invalido } = require('../respuestas');
const ESTADOS = ['pendiente', 'respondido'];

// POST /api/contacto   { nombre, contacto, mensaje }
exports.crear = async (req, res) => {
  try {
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    exito(res, { id: await contactos.crear(datos) }, 201);
  } catch (e) { console.error(e); fallo(res, 'No se pudo enviar el mensaje'); }
};

// GET /api/admin/contactos?estado=pendiente
exports.adminListar = async (req, res) => {
  try {
    const estado = req.query.estado || 'pendiente';
    if (!ESTADOS.includes(estado)) return invalido(res, { estado: 'Estado no válido.' });
    exito(res, await contactos.listarPorEstado(estado));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer los mensajes'); }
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
  } catch (e) { console.error(e); fallo(res, 'No se pudo actualizar el mensaje'); }
};
