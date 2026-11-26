// Chat interno. Lado visitante (por sesión) y lado administrador.
const crypto = require('crypto');
const chat = require('../modelos/chatModelo');
const { validar } = require('../validadores/mensajeChat');
const { exito, fallo, invalido } = require('../respuestas');

const MAX_POR_MINUTO = 10;
function limitado(req) {
  const ahora = Date.now();
  const lista = (req.session.chatEnvios || []).filter((t) => ahora - t < 60000);
  if (lista.length >= MAX_POR_MINUTO) { req.session.chatEnvios = lista; return true; }
  lista.push(ahora); req.session.chatEnvios = lista; return false;
}
const idValido = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };

// ---------- Visitante ----------
// GET /api/chat/mensajes
exports.misMensajes = async (req, res) => {
  try {
    const conv = req.session.chatToken && await chat.buscarPorToken(req.session.chatToken);
    exito(res, { mensajes: conv ? await chat.listarMensajes(conv.id) : [] });
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el chat'); }
};

// POST /api/chat/mensajes   { contenido, nombre (solo el primero) }
exports.enviarVisitante = async (req, res) => {
  try {
    let conv = req.session.chatToken && await chat.buscarPorToken(req.session.chatToken);
    const { datos, errores } = validar(req.body, { pedirNombre: !conv });
    if (Object.keys(errores).length) return invalido(res, errores);
    if (limitado(req)) return fallo(res, 'Estás enviando demasiados mensajes. Espera un minuto.', 429);
    if (!conv) {
      const token = crypto.randomBytes(24).toString('hex');
      conv = { id: await chat.crearConversacion({ nombre: datos.nombre, token }) };
      req.session.chatToken = token;
    }
    await chat.anadirMensaje({ conversacionId: conv.id, emisor: 'visitante', contenido: datos.contenido });
    exito(res, { mensajes: await chat.listarMensajes(conv.id) }, 201);
  } catch (e) { console.error(e); fallo(res, 'No se pudo enviar el mensaje'); }
};

// ---------- Administrador ----------
// GET /api/admin/chats?q=texto   -> lista + total de conversaciones sin leer (para el menú)
exports.listar = async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim().slice(0, 100);
    exito(res, { chats: await chat.listarConversaciones(q), sin_leer: await chat.contarSinLeer() });
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer los chats'); }
};

// GET /api/admin/chats/:id/mensajes   (marca como leídos los del visitante)
exports.mensajes = async (req, res) => {
  try {
    const id = idValido(req.params.id);
    const conv = id && await chat.buscarConversacion(id);
    if (!conv) return fallo(res, 'Chat no encontrado', 404);
    await chat.marcarLeidos(id);
    exito(res, { chat: { ...conv, sin_leer: 0 }, mensajes: await chat.listarMensajes(id) });
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el chat'); }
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
  } catch (e) { console.error(e); fallo(res, 'No se pudo enviar la respuesta'); }
};
