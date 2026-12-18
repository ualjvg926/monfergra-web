// MODELO de cliente. La cuenta guarda el perfil y cada pedido conserva su propia facturación.
//   anotarAcceso(id) -> actualiza el último acceso y registra la entrada
//   crear({ nombre, correo, telefono, hash, pedidosDeSesion }) -> CLIENTE | null   (null si el correo ya existe)
//     Los pedidos de la sesión que aún no son de ninguna cuenta pasan a la nueva. Cada pedido guarda sus datos de
//     facturación (pedido.factura_*), así que no cambian; el NIF y la dirección del más reciente inician el perfil.
//     Guarda cuándo se aceptó la privacidad (cliente.fecha_acepta_privacidad): el validador la exige.
//   buscarPorCorreo(correo)      -> { id, correo, nombre, contrasena_hash } | null
//   buscarPorId(id)              -> CLIENTE | null
//   actualizar(id, { nombre, persona_contacto, telefono, nif, direccion }) -> CLIENTE | null
//   contrasenaDe(id)             -> hash | null
//   cambiarContrasena(id, hash)
//     CLIENTE = { id, nombre, persona_contacto, correo, telefono, nif, direccion, fecha_alta }
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');

async function buscarPorId(id) {
  const [f] = await bd.query('SELECT id, nombre, persona_contacto, correo, telefono, fecha_alta, nif, direccion FROM cliente WHERE id = ?', [id]);
  return f[0] || null;
}

async function buscarPorCorreo(correo) {
  const [f] = await bd.query(
    'SELECT id, correo, nombre, contrasena_hash FROM cliente WHERE correo = ?', [correo]);
  return f[0] || null;
}

async function crear({ nombre, correo, telefono, hash, pedidosDeSesion = [] }) {
  try {
    const id = await transaccion(async (con) => {
      const [propios] = pedidosDeSesion.length ? await con.query(
        `SELECT id, factura_nif, factura_direccion FROM pedido WHERE id IN (?) AND cliente_id IS NULL
         ORDER BY id DESC FOR UPDATE`, [pedidosDeSesion]) : [[]];
      const [c] = await con.query(
        `INSERT INTO cliente (correo, contrasena_hash, nombre, telefono, nif, direccion, fecha_acepta_privacidad)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
        [correo, hash, nombre, telefono || null, propios[0]?.factura_nif ?? null, propios[0]?.factura_direccion ?? null]);
      if (propios.length) await con.query('UPDATE pedido SET cliente_id = ? WHERE id IN (?) AND cliente_id IS NULL',
        [c.insertId, propios.map((p) => p.id)]);
      await actividad.anotar(con, { clienteId: c.insertId, accion: 'cliente.registrar', entidad: 'cliente', entidadId: c.insertId });
      return c.insertId;
    });
    return buscarPorId(id);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return null;
    throw e;
  }
}

async function cambio(id, accion, sql, valores) {
  return transaccion(async (con) => {
    const [r] = await con.query(sql, [...valores, id]);
    if (!r.affectedRows) return false;
    await actividad.anotar(con, { clienteId: id, accion, entidad: 'cliente', entidadId: id });
    return true;
  });
}

async function anotarAcceso(id) {
  await cambio(id, 'cliente.entrar', 'UPDATE cliente SET ultimo_acceso = NOW() WHERE id = ?', []);
}

async function actualizar(id, { nombre, persona_contacto, telefono, nif, direccion }) {
  const existe = await cambio(id, 'cliente.actualizar',
    'UPDATE cliente SET nombre = ?, persona_contacto = ?, telefono = ?, nif = ?, direccion = ? WHERE id = ?',
    [nombre, persona_contacto || null, telefono || null, nif || null, direccion || null]);
  return existe ? buscarPorId(id) : null;
}

async function contrasenaDe(id) {
  const [f] = await bd.query('SELECT contrasena_hash FROM cliente WHERE id = ?', [id]);
  return f[0] ? f[0].contrasena_hash : null;
}

async function cambiarContrasena(id, hash) {
  await cambio(id, 'cliente.cambiar_contrasena', 'UPDATE cliente SET contrasena_hash = ? WHERE id = ?', [hash]);
}
module.exports = { crear, buscarPorCorreo, buscarPorId, actualizar, anotarAcceso, contrasenaDe, cambiarContrasena };
