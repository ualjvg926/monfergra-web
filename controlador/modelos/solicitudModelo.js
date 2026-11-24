// MODELO de solicitud (presupuestos y socorrismo). Único sitio con SQL de esta entidad.
// Si Jose cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   listarPorEstado(estado) -> [ fila ]      (ver CONSULTA)
//   buscarPorId(id)         -> fila | null
//   confirmar(id, adminId, fechaHora) -> fila actualizada | null   (solo si estaba 'pendiente')
const bd = require('./conexion');

const CONSULTA = `
  SELECT s.id, s.estado, s.importe, s.fecha_solicitud, s.fecha_confirmacion, s.confirmada_por,
         sv.id AS servicio_id, sv.nombre AS servicio, sv.tipo_solicitud,
         v.nombre AS visitante_nombre, v.correo AS visitante_correo, v.telefono AS visitante_telefono,
         sp.localidad, sp.descripcion, sp.fecha_hora_visita,
         ss.direccion_piscina, ss.fecha_inicio, ss.fecha_fin, ss.horario, ss.observaciones
  FROM solicitud s
  JOIN servicio sv ON sv.id = s.servicio_id
  JOIN pedido p ON p.id = s.pedido_id
  JOIN visitante v ON v.id = p.visitante_id
  LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id
  LEFT JOIN solicitud_socorrismo ss ON ss.solicitud_id = s.id`;

async function listarPorEstado(estado) {
  const [filas] = await bd.query(`${CONSULTA} WHERE s.estado = ? ORDER BY s.fecha_solicitud, s.id`, [estado]);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await bd.query(`${CONSULTA} WHERE s.id = ?`, [id]);
  return filas[0] || null;
}

// Confirma en una transacción. fechaHora: 'YYYY-MM-DD HH:mm:00' (null si no es de presupuesto).
async function confirmar(id, adminId, fechaHora) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [r] = await con.query(
      `UPDATE solicitud SET estado = 'confirmada', fecha_confirmacion = NOW(), confirmada_por = ?
       WHERE id = ? AND estado = 'pendiente'`, [adminId, id]);
    if (r.affectedRows === 0) { await con.rollback(); return null; }
    if (fechaHora) {
      await con.query('UPDATE solicitud_presupuesto SET fecha_hora_visita = ? WHERE solicitud_id = ?', [fechaHora, id]);
    }
    await con.commit();
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
  return buscarPorId(id);
}
module.exports = { listarPorEstado, buscarPorId, confirmar };
