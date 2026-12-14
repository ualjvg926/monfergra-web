// MODELO de administrador. Único sitio con SQL de esta entidad (ver servicioModelo.js).
//   buscarPorUsuario(usuario) -> { id, usuario, contrasena_hash } | null
//   guardar(usuario, hash, correo?) -> conserva el correo anterior si se omite
//   usuariosConHash(hash)     -> [ usuario ]  los que tienen exactamente ese hash (ver servidor.js)
const bd = require('./conexion');

async function buscarPorUsuario(usuario) {
  const [filas] = await bd.query(
    'SELECT id, usuario, contrasena_hash FROM administrador WHERE usuario = ?', [usuario]);
  return filas[0] || null;
}

async function guardar(usuario, hash, correo = null) {
  await bd.query(
    `INSERT INTO administrador (usuario, contrasena_hash, correo) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE contrasena_hash = VALUES(contrasena_hash), correo = COALESCE(VALUES(correo), correo)`,
    [usuario, hash, correo]);
}
async function correoDe(id) {
  try {
    const [filas] = await bd.query('SELECT correo FROM administrador WHERE id = ?', [id]);
    return filas[0]?.correo || null;
  } catch (error) {
    // Las instalaciones anteriores pueden seguir funcionando mientras se añade la columna.
    if (error.code === 'ER_BAD_FIELD_ERROR') return null;
    throw error;
  }
}
async function usuariosConHash(hash) {
  const [filas] = await bd.query('SELECT usuario FROM administrador WHERE contrasena_hash = ?', [hash]);
  return filas.map((f) => f.usuario);
}
module.exports = { buscarPorUsuario, correoDe, guardar, usuariosConHash };
