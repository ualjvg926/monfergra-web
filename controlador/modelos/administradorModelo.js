// MODELO de administrador. Único sitio con SQL de esta entidad (ver servicioModelo.js).
//   buscarPorUsuario(usuario) -> { id, usuario, contrasena_hash } | null
//   guardar(usuario, hash, correo?) -> conserva el correo si se omite y falla si pertenece a otra cuenta
//   anotarAcceso(id) -> actualiza el último acceso y registra la entrada
//   usuariosConHash(hash)     -> [ usuario ]  los que tienen exactamente ese hash (ver servidor.js)
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');

async function buscarPorUsuario(usuario) {
  const [filas] = await bd.query(
    'SELECT id, usuario, contrasena_hash FROM administrador WHERE usuario = ? AND activo = 1', [usuario]);
  return filas[0] || null;
}

async function guardar(usuario, hash, correo = null) {
  // Solo el usuario identifica la cuenta. El correo nunca decide qué contraseña cambiar.
  try {
    await transaccion(async (con) => {
      const [cuentas] = await con.query('SELECT id FROM administrador WHERE usuario = ? FOR UPDATE', [usuario]);
      if (cuentas.length) {
        await con.query('UPDATE administrador SET contrasena_hash = ?, correo = COALESCE(?, correo) WHERE id = ?',
          [hash, correo, cuentas[0].id]);
      } else {
        await con.query('INSERT INTO administrador (usuario, contrasena_hash, correo) VALUES (?, ?, ?)',
          [usuario, hash, correo]);
      }
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY' && String(e.sqlMessage || e.message).includes('uq_administrador_correo'))
      throw new Error('El correo ya pertenece a otro administrador.');
    throw e;
  }
}

async function anotarAcceso(id) {
  await transaccion(async (con) => {
    await con.query('UPDATE administrador SET ultimo_acceso = NOW() WHERE id = ?', [id]);
    await actividad.anotar(con, { administradorId: id, accion: 'administrador.entrar', entidad: 'administrador', entidadId: id });
  });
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
module.exports = { buscarPorUsuario, correoDe, guardar, anotarAcceso, usuariosConHash };
