// MODELO de obra_realizada y foto_obra. Único sitio con SQL de esta entidad.
//   listar(servicioId|null) -> [{ id, servicio_id, servicio, titulo, anio, destacada, fecha_publicacion, fotos:[{ orden, ruta }] }]
//   buscarPorId(id)         -> igual | null
//   crear({ servicio_id, titulo, anio, destacada, rutas:[...] }, adminId) -> id     (transacción; rutas = 'obras/<archivo>')
//   actualizar(id, { servicio_id, titulo, anio, destacada? }, adminId) -> obra | null   (sin destacada, no cambia)
//   eliminar(id, adminId)            -> rutas de sus fotos | null (borra obra y filas de foto_obra)
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');
const SEL = `SELECT o.id, o.servicio_id, sv.nombre AS servicio, o.titulo, o.anio, o.destacada, o.fecha_publicacion
  FROM obra_realizada o JOIN servicio sv ON sv.id = o.servicio_id`;

async function conFotos(obras) {
  if (!obras.length) return obras;
  const [f] = await bd.query('SELECT obra_id, ruta, orden FROM foto_obra WHERE obra_id IN (?) ORDER BY obra_id, orden',
    [obras.map((o) => o.id)]);
  return obras.map((o) => ({ ...o, destacada: Boolean(o.destacada), fotos: f.filter((x) => x.obra_id === o.id).map(({ ruta, orden }) => ({ ruta, orden })) }));
}
async function listar(servicioId) {
  const [o] = servicioId
    ? await bd.query(`${SEL} WHERE o.servicio_id = ? ORDER BY o.fecha_publicacion DESC, o.id DESC`, [servicioId])
    : await bd.query(`${SEL} ORDER BY o.fecha_publicacion DESC, o.id DESC`);
  return conFotos(o);
}
async function buscarPorId(id) {
  const [o] = await bd.query(`${SEL} WHERE o.id = ?`, [id]);
  return o[0] ? (await conFotos(o))[0] : null;
}
async function crear({ servicio_id, titulo, anio, destacada, rutas }, adminId) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [r] = await con.query('INSERT INTO obra_realizada (servicio_id, titulo, anio, destacada, creada_por) VALUES (?, ?, ?, ?, ?)',
      [servicio_id, titulo, anio, Boolean(destacada), adminId]);
    for (let i = 0; i < rutas.length; i++)
      await con.query('INSERT INTO foto_obra (obra_id, ruta, orden) VALUES (?, ?, ?)', [r.insertId, rutas[i], i + 1]);
    await actividad.anotar(con, { administradorId: adminId, accion: 'obra.crear', entidad: 'obra_realizada', entidadId: r.insertId });
    await con.commit();
    return r.insertId;
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}
async function actualizar(id, { servicio_id, titulo, anio, destacada }, adminId) {
  const cambio = await transaccion(async (con) => {
    const [r] = await con.query(
      `UPDATE obra_realizada SET servicio_id = ?, titulo = ?, anio = ?, destacada = COALESCE(?, destacada),
       actualizada_por = ?, fecha_actualizacion = NOW() WHERE id = ?`,
      [servicio_id, titulo, anio, destacada ?? null, adminId, id]);
    if (!r.affectedRows) return false;
    await actividad.anotar(con, { administradorId: adminId, accion: 'obra.editar', entidad: 'obra_realizada', entidadId: id });
    return true;
  });
  return cambio ? buscarPorId(id) : null;
}
async function eliminar(id, adminId) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [f] = await con.query('SELECT ruta FROM foto_obra WHERE obra_id = ?', [id]);
    await con.query('DELETE FROM foto_obra WHERE obra_id = ?', [id]);
    const [r] = await con.query('DELETE FROM obra_realizada WHERE id = ?', [id]);
    if (r.affectedRows) await actividad.anotar(con, { administradorId: adminId, accion: 'obra.borrar', entidad: 'obra_realizada', entidadId: id });
    await con.commit();
    return r.affectedRows ? f.map((x) => x.ruta) : null;
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}
module.exports = { listar, buscarPorId, crear, actualizar, eliminar };
