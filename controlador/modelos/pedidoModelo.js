// MODELO de pedido. Único sitio con SQL de pedidos. Si Jose cambia el modelo, solo se
// sustituye el cuerpo de estas funciones manteniendo lo que reciben y devuelven:
//   crear({ visitante, lineas }) -> { pedido_id, total, solicitudes: [{ id, linea_id, fotos: [{ orden, ruta }] }] }
//     visitante: { nombre, correo, telefono, nif, direccion }
//     lineas:    [{ linea_id, servicio_id, tipo_solicitud, importe (ya con oferta), oferta_id|null, datos:{...campos del tipo}, fotos:[{orden, archivo}] }]
//     Todo en una transacción. El pedido queda 'pendiente_pago'.
//     Convención de rutas de fotos: 'solicitudes/<solicitud_id>/<archivo>'.
//   buscarPorId(id) -> { id, fecha, estado, total, solicitudes: [{ id, servicio, importe, estado }] } | null
const bd = require('./conexion');

async function crear({ visitante, lineas }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [v] = await con.query(
      `INSERT INTO visitante (nombre, correo, telefono, nif, direccion, fecha_primer_pedido)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [visitante.nombre, visitante.correo, visitante.telefono || null, visitante.nif || null, visitante.direccion]);
    const [p] = await con.query(
      "INSERT INTO pedido (visitante_id, estado) VALUES (?, 'pendiente_pago')", [v.insertId]);
    const solicitudes = [];
    let total = 0;
    for (const l of lineas) {
      const [s] = await con.query(
        "INSERT INTO solicitud (pedido_id, servicio_id, oferta_id, importe, estado) VALUES (?, ?, ?, ?, 'pendiente')",
        [p.insertId, l.servicio_id, l.oferta_id || null, l.importe]);
      total += Number(l.importe);
      const d = l.datos;
      if (l.tipo_solicitud === 'presupuesto') {
        await con.query('INSERT INTO solicitud_presupuesto (solicitud_id, localidad, descripcion) VALUES (?, ?, ?)',
          [s.insertId, d.localidad, d.descripcion]);
      } else {
        await con.query(
          `INSERT INTO solicitud_socorrismo (solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, horario, observaciones)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [s.insertId, d.direccion_piscina, d.fecha_inicio, d.fecha_fin, d.horario, d.observaciones || null]);
      }
      const fotos = [];
      for (const f of l.fotos) {
        const ruta = `solicitudes/${s.insertId}/${f.archivo}`;
        await con.query('INSERT INTO foto_solicitud (solicitud_id, ruta, orden) VALUES (?, ?, ?)',
          [s.insertId, ruta, f.orden]);
        fotos.push({ orden: f.orden, ruta });
      }
      solicitudes.push({ id: s.insertId, linea_id: l.linea_id, fotos });
    }
    await con.commit();
    return { pedido_id: p.insertId, total: total.toFixed(2), solicitudes };
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

async function buscarPorId(id) {
  const [p] = await bd.query('SELECT id, fecha, estado FROM pedido WHERE id = ?', [id]);
  if (!p[0]) return null;
  const [s] = await bd.query(
    `SELECT s.id, sv.nombre AS servicio, s.importe, s.estado
     FROM solicitud s JOIN servicio sv ON sv.id = s.servicio_id WHERE s.pedido_id = ? ORDER BY s.id`, [id]);
  const total = s.reduce((a, x) => a + Number(x.importe), 0).toFixed(2);
  return { ...p[0], total, solicitudes: s };
}
module.exports = { crear, buscarPorId };
