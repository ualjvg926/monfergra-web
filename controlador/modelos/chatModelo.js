// MODELO del chat interno (conversacion + mensaje_chat). Único sitio con SQL del chat.
// Si Jose cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   crearConversacion({ nombre, token, clienteId? }) -> id    (clienteId: conversación de un cliente con cuenta)
//   buscarPorToken(token)                     -> { id } | null
//   buscarDeCliente(clienteId)                -> { id, token } | null   (la más reciente)
//   asociarACliente(token, clienteId)         -> la conversación del visitante pasa a la cuenta (si no tenía dueño)
//   buscarConversacion(id)                    -> fila de listarConversaciones | null
//   listarConversaciones(texto)               -> [{ id, nombre, telefono, ultimo_mensaje, ultima_fecha, sin_leer }]
//   listarMensajes(conversacionId)            -> [{ id, emisor, contenido, fecha, leido }]
//   anadirMensaje({ conversacionId, emisor, administradorId, contenido }) -> id
//   marcarLeidos(conversacionId)              -> marca como leídos los mensajes del visitante
//   contarSinLeer()                           -> nº de conversaciones con mensajes sin leer
const bd = require('./conexion');
const { parecido } = require('./buscar');

const BASE = `
  SELECT conv.id,
         COALESCE(cl.nombre, conv.nombre_visitante, 'Visitante') AS nombre,
         cl.telefono,
         conv.fecha_inicio,
         (SELECT m.contenido FROM mensaje_chat m WHERE m.conversacion_id = conv.id ORDER BY m.id DESC LIMIT 1) AS ultimo_mensaje,
         (SELECT m.fecha FROM mensaje_chat m WHERE m.conversacion_id = conv.id ORDER BY m.id DESC LIMIT 1) AS ultima_fecha,
         (SELECT COUNT(*) FROM mensaje_chat m WHERE m.conversacion_id = conv.id AND m.emisor = 'visitante' AND m.leido = 0) AS sin_leer
  FROM conversacion conv
  LEFT JOIN cliente cl ON cl.id = conv.cliente_id`;

async function crearConversacion({ nombre, token, clienteId = null }) {
  const [r] = await bd.query(
    'INSERT INTO conversacion (cliente_id, token_visitante, nombre_visitante) VALUES (?, ?, ?)',
    [clienteId, token, nombre || null]);
  return r.insertId;
}

async function buscarDeCliente(clienteId) {
  const [f] = await bd.query(
    'SELECT id, token_visitante AS token FROM conversacion WHERE cliente_id = ? ORDER BY id DESC LIMIT 1', [clienteId]);
  return f[0] || null;
}

async function asociarACliente(token, clienteId) {
  await bd.query('UPDATE conversacion SET cliente_id = ? WHERE token_visitante = ? AND cliente_id IS NULL',
    [clienteId, token]);
}

async function buscarPorToken(token) {
  const [f] = await bd.query('SELECT id FROM conversacion WHERE token_visitante = ?', [token]);
  return f[0] || null;
}

async function buscarConversacion(id) {
  const [f] = await bd.query(`${BASE} WHERE conv.id = ?`, [id]);
  return f[0] || null;
}

async function listarConversaciones(texto) {
  const filtro = texto
    ? " WHERE COALESCE(cl.nombre, conv.nombre_visitante, '') LIKE ? ESCAPE '!' OR cl.telefono LIKE ? ESCAPE '!'" : '';
  const params = texto ? [parecido(texto), parecido(texto)] : [];
  const [f] = await bd.query(`${BASE}${filtro} ORDER BY ultima_fecha DESC, conv.id DESC`, params);
  return f;
}

async function listarMensajes(conversacionId) {
  const [f] = await bd.query(
    'SELECT id, emisor, contenido, fecha, leido FROM mensaje_chat WHERE conversacion_id = ? ORDER BY id',
    [conversacionId]);
  return f;
}

async function anadirMensaje({ conversacionId, emisor, administradorId = null, contenido }) {
  const [r] = await bd.query(
    'INSERT INTO mensaje_chat (conversacion_id, emisor, administrador_id, contenido, leido) VALUES (?, ?, ?, ?, ?)',
    [conversacionId, emisor, administradorId, contenido, emisor === 'administrador' ? 1 : 0]);
  return r.insertId;
}

async function marcarLeidos(conversacionId) {
  await bd.query(
    "UPDATE mensaje_chat SET leido = 1 WHERE conversacion_id = ? AND emisor = 'visitante' AND leido = 0",
    [conversacionId]);
}

async function contarSinLeer() {
  const [f] = await bd.query(
    "SELECT COUNT(DISTINCT conversacion_id) AS n FROM mensaje_chat WHERE emisor = 'visitante' AND leido = 0");
  return f[0].n;
}
module.exports = { crearConversacion, buscarPorToken, buscarDeCliente, asociarACliente, buscarConversacion,
  listarConversaciones, listarMensajes, anadirMensaje, marcarLeidos, contarSinLeer };
