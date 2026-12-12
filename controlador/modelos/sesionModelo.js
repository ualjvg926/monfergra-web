// MODELO de sesion (tabla de modelo/sesiones.sql). Único sitio con SQL de las sesiones.
//   leer(id) -> texto | null (solo si no ha caducado)
//   guardar(id, datos, segundos), renovar(id, segundos), borrar(id), borrarCaducadas()
//   borrarDeUsuario(rol, usuarioId, excepto) -> nº de sesiones borradas (todas las de ese usuario menos `excepto`)
const bd = require('./conexion');

async function leer(id) {
  const [f] = await bd.query('SELECT datos FROM sesion WHERE id = ? AND caduca > NOW()', [id]);
  return f[0] ? f[0].datos : null;
}
async function guardar(id, datos, segundos) {
  await bd.query(
    `INSERT INTO sesion (id, datos, caduca) VALUES (?, ?, NOW() + INTERVAL ? SECOND)
     ON DUPLICATE KEY UPDATE datos = VALUES(datos), caduca = VALUES(caduca)`, [id, datos, segundos]);
}
async function renovar(id, segundos) {
  await bd.query('UPDATE sesion SET caduca = NOW() + INTERVAL ? SECOND WHERE id = ?', [segundos, id]);
}
async function borrar(id) { await bd.query('DELETE FROM sesion WHERE id = ?', [id]); }
async function borrarCaducadas() { await bd.query('DELETE FROM sesion WHERE caduca <= NOW()'); }
// datos es el JSON de la sesión: { usuario: { id, rol, ... }, ... }. JSON_EXTRACT existe en MariaDB y en MySQL.
async function borrarDeUsuario(rol, usuarioId, excepto) {
  const [r] = await bd.query(
    `DELETE FROM sesion WHERE id <> ? AND JSON_UNQUOTE(JSON_EXTRACT(datos, '$.usuario.rol')) = ?
       AND JSON_EXTRACT(datos, '$.usuario.id') = ?`, [excepto || '', rol, usuarioId]);
  return r.affectedRows;
}
module.exports = { leer, guardar, renovar, borrar, borrarCaducadas, borrarDeUsuario };
