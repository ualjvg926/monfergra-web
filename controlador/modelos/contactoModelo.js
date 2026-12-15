// MODELO de mensaje_contacto. Único sitio con SQL de esta entidad.
//   crear({ nombre, contacto, mensaje, clienteId? }) -> id
//     Guarda cuándo se aceptó la privacidad (fecha_acepta_privacidad): el validador la exige.
//   listarPorEstado(estado)                  -> [{ id, nombre, contacto, mensaje, fecha, estado, atendido_por, fecha_respuesta }]
//   marcarRespondido(id, adminId)            -> fila | null   (solo si estaba 'pendiente')
//   buscarPorId(id)                          -> fila | null
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');
const COLS = 'id, cliente_id, nombre, contacto, mensaje, fecha, estado, atendido_por, fecha_respuesta';

async function crear({ nombre, contacto, mensaje, clienteId = null }) {
  const [r] = await bd.query(
    `INSERT INTO mensaje_contacto (cliente_id, nombre, contacto, mensaje, fecha_acepta_privacidad)
     VALUES (?, ?, ?, ?, NOW())`, [clienteId, nombre, contacto, mensaje]);
  return r.insertId;
}
async function listarPorEstado(estado) {
  const [f] = await bd.query(`SELECT ${COLS} FROM mensaje_contacto WHERE estado = ? ORDER BY fecha DESC, id DESC`, [estado]);
  return f;
}
async function buscarPorId(id) {
  const [f] = await bd.query(`SELECT ${COLS} FROM mensaje_contacto WHERE id = ?`, [id]);
  return f[0] || null;
}
async function marcarRespondido(id, adminId) {
  const cambio = await transaccion(async (con) => {
    const [r] = await con.query(
      "UPDATE mensaje_contacto SET estado = 'respondido', atendido_por = ?, fecha_respuesta = NOW() WHERE id = ? AND estado = 'pendiente'",
      [adminId, id]);
    if (!r.affectedRows) return false;
    await actividad.anotar(con, { administradorId: adminId, accion: 'contacto.responder', entidad: 'mensaje_contacto', entidadId: id });
    return true;
  });
  return cambio ? buscarPorId(id) : null;
}
module.exports = { crear, listarPorEstado, buscarPorId, marcarRespondido };
