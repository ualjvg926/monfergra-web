// MODELO de encuesta. Único sitio con SQL de esta entidad.
//   crear({ servicio_id, puntuacion, comentario, nombre_mostrado, clienteId? }) -> id   (publicada = false)
//   resumen()            -> { total, media, por_servicio: [{ servicio_id, servicio, total, media }] }
//        Solo cuentan las valoraciones PUBLICADAS (decisión del equipo, 12/12): las que el administrador no ha
//        revisado no mueven la nota que ve el público.
//   listarPublicadas(n)  -> [{ id, servicio, puntuacion, comentario, nombre_mostrado, fecha }]  (solo publicada = 1, con comentario)
//   listarAdmin(publicada|null) -> todas las filas con su servicio, más nuevas primero
//   cambiarPublicada(id, valor, adminId) -> fila | null
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');

async function crear({ servicio_id, puntuacion, comentario, nombre_mostrado, clienteId = null }) {
  const [r] = await bd.query(
    'INSERT INTO encuesta (servicio_id, puntuacion, comentario, nombre_mostrado, cliente_id) VALUES (?, ?, ?, ?, ?)',
    [servicio_id, puntuacion, comentario || null, nombre_mostrado || null, clienteId]);
  return r.insertId;
}
async function resumen() {
  const [g] = await bd.query('SELECT COUNT(*) AS total, AVG(puntuacion) AS media FROM encuesta WHERE publicada = 1');
  const [s] = await bd.query(
    `SELECT sv.id AS servicio_id, sv.nombre AS servicio, COUNT(e.id) AS total, AVG(e.puntuacion) AS media
     FROM servicio sv LEFT JOIN encuesta e ON e.servicio_id = sv.id AND e.publicada = 1
     GROUP BY sv.id, sv.nombre ORDER BY sv.id`);
  const r1 = (n) => (n === null ? null : Math.round(Number(n) * 10) / 10);
  return { total: g[0].total, media: r1(g[0].media),
           por_servicio: s.map((x) => ({ ...x, media: r1(x.media) })) };
}
async function listarPublicadas(n) {
  const [f] = await bd.query(
    `SELECT e.id, sv.nombre AS servicio, e.puntuacion, e.comentario, e.nombre_mostrado, e.fecha
     FROM encuesta e JOIN servicio sv ON sv.id = e.servicio_id
     WHERE e.publicada = 1 AND e.comentario IS NOT NULL ORDER BY e.fecha DESC, e.id DESC LIMIT ?`, [n]);
  return f;
}
const ADMIN = `SELECT e.id, e.servicio_id, sv.nombre AS servicio, e.puntuacion, e.comentario,
  e.nombre_mostrado, e.publicada, e.fecha FROM encuesta e JOIN servicio sv ON sv.id = e.servicio_id`;
async function listarAdmin(publicada) {
  const [f] = publicada === null
    ? await bd.query(`${ADMIN} ORDER BY e.fecha DESC, e.id DESC`)
    : await bd.query(`${ADMIN} WHERE e.publicada = ? ORDER BY e.fecha DESC, e.id DESC`, [publicada ? 1 : 0]);
  return f;
}
async function cambiarPublicada(id, valor, adminId) {
  const cambio = await transaccion(async (con) => {
    const [r] = await con.query('UPDATE encuesta SET publicada = ?, fecha_revision = NOW(), revisada_por = ? WHERE id = ?',
      [valor ? 1 : 0, adminId, id]);
    if (!r.affectedRows) return false;
    await actividad.anotar(con, { administradorId: adminId, accion: valor ? 'encuesta.publicar' : 'encuesta.ocultar',
      entidad: 'encuesta', entidadId: id });
    return true;
  });
  if (!cambio) return null;
  const [f] = await bd.query(`${ADMIN} WHERE e.id = ?`, [id]);
  return f[0] || null;
}
module.exports = { crear, resumen, listarPublicadas, listarAdmin, cambiarPublicada };
