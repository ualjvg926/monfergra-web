// MODELO de sesion (tabla de modelo/sesiones.sql). Único sitio con SQL de las sesiones.
//   leer(id) -> texto | null (solo si no ha caducado)
//   guardar(id, datos, segundos), renovar(id, segundos), borrar(id), borrarCaducadas()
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
module.exports = { leer, guardar, renovar, borrar, borrarCaducadas };
