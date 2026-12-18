// MODELO de oferta. Único sitio con SQL de esta entidad.
//   listarActivas()            -> ofertas con activa = 1 y hoy entre fecha_inicio y fecha_fin (orden, id)
//   activasDeServicio(id)      -> igual, solo de un servicio (para calcular el importe)
//   listarTodas()              -> todas (administrador)
//   buscarPorId(id)            -> fila | null
//   crear(datos, adminId)      -> id | GRATIS
//   actualizar(id, datos, adminId)      -> fila | null | GRATIS
//   cambiarActiva(id, activa, adminId)  -> fila | null | GRATIS   (GRATIS solo al reactivar)
//   GRATIS: con el importe del servicio leído y bloqueado dentro de la transacción, la oferta dejaría la
//   reserva gratis y no se guarda nada. Se bloquea el servicio, igual que en servicioModelo.cambiarImporte,
//   para que un cambio de importe no se cuele entre la validación del controlador y el guardado.
//   eliminar(id, adminId)               -> true | false   (lanza ER_ROW_IS_REFERENCED_2 si ya la usa una solicitud)
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');
const { importeConOferta } = require('../logica/importes');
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
const GRATIS = Symbol('GRATIS');
async function dejaGratis(con, servicioId, oferta) {
  const [[sv]] = await con.query('SELECT importe_fijo FROM servicio WHERE id = ? FOR UPDATE', [servicioId]);
  return Boolean(sv) && importeConOferta(sv.importe_fijo, oferta) <= 0;
}
// La actividad solo se escribe si la operación encontró una fila o creó la oferta.
// «comprobar» (opcional) va antes de escribir: si devuelve true, no se escribe nada y se devuelve GRATIS.
function modificar(adminId, accion, id, sql, valores, comprobar) {
  return transaccion(async (con) => {
    if (comprobar && await comprobar(con)) return GRATIS;
    const [r] = await con.query(sql, valores);
    if (!r.affectedRows) return null;
    const entidadId = id ?? r.insertId;
    await actividad.anotar(con, { administradorId: adminId, accion, entidad: 'oferta', entidadId });
    return entidadId;
  });
}
const campos = (d) => [d.servicio_id, d.titulo, d.descripcion || null, d.tipo_descuento, d.valor,
  d.fecha_inicio, d.fecha_fin, d.activa ? 1 : 0, d.orden];

async function crear(d, adminId) {
  return modificar(adminId, 'oferta.crear', null,
    `INSERT INTO oferta (servicio_id, titulo, descripcion, tipo_descuento, valor, fecha_inicio, fecha_fin, activa, orden, creada_por)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [...campos(d), adminId], (con) => dejaGratis(con, d.servicio_id, d));
}
async function actualizar(id, d, adminId) {
  const cambio = await modificar(adminId, 'oferta.editar', id,
    `UPDATE oferta SET servicio_id=?, titulo=?, descripcion=?, tipo_descuento=?, valor=?, fecha_inicio=?,
     fecha_fin=?, activa=?, orden=? WHERE id=?`, [...campos(d), id], (con) => dejaGratis(con, d.servicio_id, d));
  return cambio === GRATIS ? GRATIS : cambio ? buscarPorId(id) : null;
}
// Al reactivar se vuelve a comprobar: el importe del servicio ha podido bajar mientras estaba desactivada.
async function cambiarActiva(id, activa, adminId) {
  const comprobar = activa ? async (con) => {
    const [[o]] = await con.query('SELECT servicio_id, tipo_descuento, valor FROM oferta WHERE id = ?', [id]);
    return Boolean(o) && dejaGratis(con, o.servicio_id, o);
  } : null;
  const cambio = await modificar(adminId, activa ? 'oferta.activar' : 'oferta.desactivar', id,
    'UPDATE oferta SET activa = ? WHERE id = ?', [activa ? 1 : 0, id], comprobar);
  return cambio === GRATIS ? GRATIS : cambio ? buscarPorId(id) : null;
}
async function eliminar(id, adminId) {
  return Boolean(await modificar(adminId, 'oferta.borrar', id, 'DELETE FROM oferta WHERE id = ?', [id]));
}
module.exports = { listarActivas, activasDeServicio, listarTodas, buscarPorId, crear, actualizar, cambiarActiva, eliminar, GRATIS };
