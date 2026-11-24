// MODELO de administrador. Único sitio con SQL de esta entidad (ver servicioModelo.js).
//   buscarPorUsuario(usuario) -> { id, usuario, contrasena_hash } | null
const bd = require('./conexion');

async function buscarPorUsuario(usuario) {
  const [filas] = await bd.query(
    'SELECT id, usuario, contrasena_hash FROM administrador WHERE usuario = ?', [usuario]);
  return filas[0] || null;
}
module.exports = { buscarPorUsuario };
