// Chat interno. Lado visitante (por sesión) y lado administrador.
const crypto = require('crypto');
const chat = require('../modelos/chatModelo');
const { validar } = require('../validadores/mensajeChat');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

const idValido = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };

// ---------- Visitante y cliente ----------
// La conversación de un visitante va ligada a su sesión (chatToken). La de un cliente con cuenta, a la cuenta:
// al entrar desde otro navegador recupera su conversación y su historial.
const clienteDe = (req) => (req.session.usuario?.rol === 'cliente' ? req.session.usuario : null);

async function conversacionDe(req) {
  if (req.session.chatToken) {
    const conv = await chat.buscarPorToken(req.session.chatToken);
    if (conv) return conv;
  }
  const cliente = clienteDe(req);
  const propia = cliente && await chat.buscarDeCliente(cliente.id);
  if (!propia?.token) return null;
  req.session.chatToken = propia.token;
  return { id: propia.id };
}

// GET /api/chat/mensajes
exports.misMensajes = async (req, res) => {
  try {
    const conv = await conversacionDe(req);
    exito(res, { mensajes: conv ? await chat.listarMensajes(conv.id) : [] });
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el chat'); }
};

// POST /api/chat/mensajes   { contenido, nombre (solo el primero; un cliente no lo necesita) }
exports.enviarVisitante = async (req, res) => {
  try {
    let conv = await conversacionDe(req);
    const cliente = clienteDe(req);
    const { datos, errores } = validar(req.body, { pedirNombre: !conv && !cliente });
    if (Object.keys(errores).length) return invalido(res, errores);
    if (!conv) {
      const token = crypto.randomBytes(24).toString('hex');
      conv = { id: await chat.crearConversacion({ nombre: cliente ? cliente.nombre : datos.nombre, token,
        clienteId: cliente?.id }) };
      req.session.chatToken = token;
    }
    await chat.anadirMensaje({ conversacionId: conv.id, emisor: 'visitante', contenido: datos.contenido });
    exito(res, { mensajes: await chat.listarMensajes(conv.id) }, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo enviar el mensaje'); }
};

// ---------- Administrador ----------
// GET /api/admin/chats?q=texto   -> lista + total de conversaciones sin leer (para el menú)
exports.listar = async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim().slice(0, 100);
    exito(res, { chats: await chat.listarConversaciones(q), sin_leer: await chat.contarSinLeer() });
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer los chats'); }
};

// GET /api/admin/chats/:id/mensajes   (marca como leídos los del visitante)
exports.mensajes = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    const conv = id && await chat.buscarConversacion(id);
    if (!conv) return fallo(res, 'Chat no encontrado', 404);
    await chat.marcarLeidos(id);
    exito(res, { chat: { ...conv, sin_leer: 0 }, mensajes: await chat.listarMensajes(id) });
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el chat'); }
};

// POST /api/admin/chats/:id/mensajes   { contenido }
exports.responder = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    const conv = id && await chat.buscarConversacion(id);
    if (!conv) return fallo(res, 'Chat no encontrado', 404);
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    await chat.anadirMensaje({ conversacionId: id, emisor: 'administrador',
      administradorId: req.session.usuario.id, contenido: datos.contenido });
    exito(res, { mensajes: await chat.listarMensajes(id) }, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo enviar la respuesta'); }
};
