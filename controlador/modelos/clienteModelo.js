// MODELO de cliente (tablas cliente y visitante). Único sitio con SQL de las cuentas de cliente.
// Cada cliente tiene un visitante (cliente.visitante_id): ahí están sus pedidos y sus datos de facturación.
// Si cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   crear({ nombre, correo, telefono, hash, pedidosDeSesion }) -> CLIENTE | null   (null si el correo ya existe)
//     Los pedidos de la sesión que aún no son de ninguna cuenta pasan a la nueva. Cada pedido guarda sus datos de
//     facturación (pedido.factura_*), así que no cambian; el NIF y la dirección del más reciente inician el perfil.
//     Guarda cuándo se aceptó la privacidad (cliente.fecha_acepta_privacidad): el validador la exige.
//   buscarPorCorreo(correo)      -> { id, visitante_id, correo, nombre, contrasena_hash } | null
//   buscarPorId(id)              -> CLIENTE | null
//   actualizar(id, { nombre, telefono, nif, direccion }) -> CLIENTE | null
//   contrasenaDe(id)             -> hash | null
//   cambiarContrasena(id, hash)
//     CLIENTE = { id, visitante_id, nombre, correo, telefono, nif, direccion, fecha_alta }
const bd = require('./conexion');

const COLUMNAS = `c.id, c.visitante_id, c.nombre, c.correo, c.telefono, c.fecha_alta, v.nif, v.direccion`;
const DESDE = 'FROM cliente c JOIN visitante v ON v.id = c.visitante_id';

async function buscarPorId(id) {
  const [f] = await bd.query(`SELECT ${COLUMNAS} ${DESDE} WHERE c.id = ?`, [id]);
  return f[0] || null;
}

async function buscarPorCorreo(correo) {
  const [f] = await bd.query(
    'SELECT id, visitante_id, correo, nombre, contrasena_hash FROM cliente WHERE correo = ?', [correo]);
  return f[0] || null;
}

async function crear({ nombre, correo, telefono, hash, pedidosDeSesion = [] }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    // Solo los pedidos que no pertenecen ya a una cuenta
    const [propios] = pedidosDeSesion.length ? await con.query(
      `SELECT p.id, p.visitante_id,
              IF(p.factura_nombre IS NULL, v.nif, p.factura_nif) AS nif,
              COALESCE(p.factura_direccion, v.direccion) AS direccion
       FROM pedido p JOIN visitante v ON v.id = p.visitante_id
       WHERE p.id IN (?) AND NOT EXISTS (SELECT 1 FROM cliente c WHERE c.visitante_id = p.visitante_id)
       ORDER BY p.id DESC FOR UPDATE`, [pedidosDeSesion]) : [[]];
    const ultimo = propios[0]; // el más reciente: de él se aprovechan los datos de facturación
    const [v] = await con.query(
      `INSERT INTO visitante (nombre, correo, telefono, nif, direccion, fecha_primer_pedido)
       VALUES (?, ?, ?, ?, ?, ${propios.length ? 'NOW()' : 'NULL'})`,
      [nombre, correo, telefono || null, ultimo?.nif || null, ultimo?.direccion || null]);
    const [c] = await con.query(
      `INSERT INTO cliente (visitante_id, correo, contrasena_hash, nombre, telefono, fecha_acepta_privacidad)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [v.insertId, correo, hash, nombre, telefono || null]);
    if (propios.length) {
      await con.query('UPDATE pedido SET visitante_id = ? WHERE id IN (?)', [v.insertId, propios.map((p) => p.id)]);
      // Los visitantes de antes se quedan sin pedidos: se borran para no dejar datos personales sueltos
      await con.query(
        `DELETE FROM visitante WHERE id IN (?)
         AND NOT EXISTS (SELECT 1 FROM pedido p WHERE p.visitante_id = visitante.id)
         AND NOT EXISTS (SELECT 1 FROM cliente c WHERE c.visitante_id = visitante.id)`,
        [[...new Set(propios.map((p) => p.visitante_id))]]);
    }
    await con.commit();
    return buscarPorId(c.insertId);
  } catch (e) {
    await con.rollback();
    if (e.code === 'ER_DUP_ENTRY') return null; // correo ya registrado
    throw e;
  } finally { con.release(); }
}

async function actualizar(id, { nombre, telefono, nif, direccion }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [r] = await con.query('UPDATE cliente SET nombre = ?, telefono = ? WHERE id = ?',
      [nombre, telefono || null, id]);
    if (!r.affectedRows) { await con.rollback(); return null; }
    await con.query(
      'UPDATE visitante SET nif = ?, direccion = ? WHERE id = (SELECT visitante_id FROM cliente WHERE id = ?)',
      [nif || null, direccion || null, id]);
    await con.commit();
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
  return buscarPorId(id);
}

async function contrasenaDe(id) {
  const [f] = await bd.query('SELECT contrasena_hash FROM cliente WHERE id = ?', [id]);
  return f[0] ? f[0].contrasena_hash : null;
}

async function cambiarContrasena(id, hash) {
  await bd.query('UPDATE cliente SET contrasena_hash = ? WHERE id = ?', [hash, id]);
}
module.exports = { crear, buscarPorCorreo, buscarPorId, actualizar, contrasenaDe, cambiarContrasena };
