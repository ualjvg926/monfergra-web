// MODELO de administrador. Único sitio con SQL de esta entidad (ver servicioModelo.js).
//   buscarPorUsuario(usuario) -> { id, usuario, contrasena_hash } | null
//   guardar(usuario, hash)    -> crea el administrador o cambia su contraseña
const bd = require('./conexion');

async function buscarPorUsuario(usuario) {
  const [filas] = await bd.query(
    'SELECT id, usuario, contrasena_hash FROM administrador WHERE usuario = ?', [usuario]);
  return filas[0] || null;
}

async function guardar(usuario, hash) {
  await bd.query(
    `INSERT INTO administrador (usuario, contrasena_hash) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE contrasena_hash = VALUES(contrasena_hash)`, [usuario, hash]);
}
module.exports = { buscarPorUsuario, guardar };
