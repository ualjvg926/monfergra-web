// MODELO de oferta. Único sitio con SQL de esta entidad.
//   listarActivas()            -> ofertas con activa = 1 y hoy entre fecha_inicio y fecha_fin (orden, id)
//   activasDeServicio(id)      -> igual, solo de un servicio (para calcular el importe)
//   listarTodas()              -> todas (administrador)
//   buscarPorId(id)            -> fila | null
//   crear(datos, adminId)      -> id
//   actualizar(id, datos)      -> fila | null
//   cambiarActiva(id, activa)  -> fila | null
//   eliminar(id)               -> true | false   (lanza ER_ROW_IS_REFERENCED_2 si ya la usa una solicitud)
const bd = require('./conexion');
const SEL = `SELECT o.id, o.servicio_id, sv.nombre AS servicio, sv.importe_fijo, o.titulo, o.descripcion,
  o.tipo_descuento, o.valor, o.fecha_inicio, o.fecha_fin, o.activa, o.orden FROM oferta o
  JOIN servicio sv ON sv.id = o.servicio_id`;
const VIGENTE = 'o.activa = 1 AND CURDATE() BETWEEN o.fecha_inicio AND o.fecha_fin';

async function listarActivas() { const [f] = await bd.query(`${SEL} WHERE ${VIGENTE} ORDER BY o.orden, o.id`); return f; }
async function activasDeServicio(id) {
  const [f] = await bd.query(`${SEL} WHERE ${VIGENTE} AND o.servicio_id = ? ORDER BY o.orden, o.id`, [id]); return f;
}
async function listarTodas() { const [f] = await bd.query(`${SEL} ORDER BY o.orden, o.id`); return f; }
async function buscarPorId(id) { const [f] = await bd.query(`${SEL} WHERE o.id = ?`, [id]); return f[0] || null; }
async function crear(d, adminId) {
  const [r] = await bd.query(
    `INSERT INTO oferta (servicio_id, titulo, descripcion, tipo_descuento, valor, fecha_inicio, fecha_fin, activa, orden, creada_por)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.servicio_id, d.titulo, d.descripcion || null, d.tipo_descuento, d.valor, d.fecha_inicio, d.fecha_fin,
     d.activa ? 1 : 0, d.orden, adminId]);
  return r.insertId;
}
async function actualizar(id, d) {
  const [r] = await bd.query(
    `UPDATE oferta SET servicio_id=?, titulo=?, descripcion=?, tipo_descuento=?, valor=?, fecha_inicio=?,
     fecha_fin=?, activa=?, orden=? WHERE id=?`,
    [d.servicio_id, d.titulo, d.descripcion || null, d.tipo_descuento, d.valor, d.fecha_inicio, d.fecha_fin,
     d.activa ? 1 : 0, d.orden, id]);
  return r.affectedRows ? buscarPorId(id) : null;
}
async function cambiarActiva(id, activa) {
  const [r] = await bd.query('UPDATE oferta SET activa = ? WHERE id = ?', [activa ? 1 : 0, id]);
  return r.affectedRows ? buscarPorId(id) : null;
}
async function eliminar(id) { const [r] = await bd.query('DELETE FROM oferta WHERE id = ?', [id]); return r.affectedRows > 0; }
module.exports = { listarActivas, activasDeServicio, listarTodas, buscarPorId, crear, actualizar, cambiarActiva, eliminar };
