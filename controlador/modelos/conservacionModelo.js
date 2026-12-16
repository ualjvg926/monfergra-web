// borrarCaducados() -> recuentos de pedidos, contactos, chats, actividad y correos,
// más archivos: { pdf: rutas, solicitudes: ids }. Solo se devuelven tras el commit.
const { transaccion } = require('./transaccion');
const actividad = require('./actividadModelo');
const plazos = require('../logica/plazos');

async function retirarPedidos(con, archivos) {
  // Se bloquean el pedido y todas sus líneas. Basta una línea abierta o reciente para salvar todo el pedido.
  // Solo se confirma tras el pago y solo se cancela sin pagar. Las pendientes del cancelado ya no están abiertas.
  const [filas] = await con.query(
    `SELECT p.id, s.id AS solicitud_id,
       ((p.estado <> 'cancelado' AND s.estado IN ('pendiente', 'confirmada')) OR
        GREATEST(COALESCE(s.fecha_confirmacion, p.fecha), COALESCE(s.fecha_rechazo, p.fecha),
                 COALESCE(s.fecha_completada, p.fecha), COALESCE(s.devuelta_en, p.fecha))
          >= NOW() - INTERVAL ? YEAR) AS conservar
     FROM pedido p LEFT JOIN solicitud s ON s.pedido_id = p.id
     WHERE p.estado IN ('pagado', 'cancelado')
       AND GREATEST(p.fecha, COALESCE(p.fecha_pago, p.fecha), COALESCE(p.fecha_cancelacion, p.fecha))
           < NOW() - INTERVAL ? YEAR FOR UPDATE`, [plazos.pedidos, plazos.pedidos]);
  const ids = new Set(filas.map((f) => f.id));
  for (const f of filas) if (f.conservar) ids.delete(f.id);
  if (!ids.size) return 0;
  archivos.solicitudes = filas.filter((f) => ids.has(f.id) && f.solicitud_id != null).map((f) => f.solicitud_id);
  const pedidos = [...ids];
  const [docs] = await con.query(
    `SELECT d.id, d.ruta_pdf FROM documento d LEFT JOIN solicitud s ON d.solicitud_id = s.id
     WHERE d.pedido_id IN (?) OR s.pedido_id IN (?) FOR UPDATE`, [pedidos, pedidos]);
  archivos.pdf = docs.map((d) => d.ruta_pdf);
  if (docs.length) await con.query('DELETE FROM documento WHERE id IN (?)', [docs.map((d) => d.id)]);
  await con.query('DELETE FROM pago WHERE pedido_id IN (?)', [pedidos]);
  const [r] = await con.query('DELETE FROM pedido WHERE id IN (?)', [pedidos]);
  return r.affectedRows;
}

async function borrarCaducados() {
  return transaccion(async (con) => {
    const archivos = { pdf: [], solicitudes: [] };
    const quitar = async (sql, anios) => (await con.query(sql, [anios]))[0].affectedRows;
    const pedidos = await retirarPedidos(con, archivos);
    const contactos = await quitar(
      `DELETE FROM mensaje_contacto WHERE GREATEST(fecha, COALESCE(fecha_respuesta, fecha))
       < NOW() - INTERVAL ? YEAR`, plazos.contactos);
    const chats = await quitar(
      `DELETE FROM conversacion WHERE COALESCE(
         (SELECT MAX(m.fecha) FROM mensaje_chat m WHERE m.conversacion_id = conversacion.id), fecha_inicio)
       < NOW() - INTERVAL ? YEAR`, plazos.chats);
    const acciones = await quitar(
      "DELETE FROM actividad WHERE accion <> 'documento.anular' AND fecha < NOW() - INTERVAL ? YEAR", plazos.registros);
    const anulaciones = await quitar(
      "DELETE FROM actividad WHERE accion = 'documento.anular' AND fecha < NOW() - INTERVAL ? YEAR", plazos.anulaciones);
    const correos = await quitar('DELETE FROM correo_enviado WHERE fecha < NOW() - INTERVAL ? YEAR', plazos.registros);
    const recuentos = { pedidos, contactos, chats, actividad: acciones + anulaciones, correos };
    if (Object.values(recuentos).some(Boolean)) {
      const detalle = Object.entries(recuentos).map(([k, v]) => `${k}=${v}`).join(' ');
      await actividad.anotar(con, { accion: 'retencion.borrar', entidad: 'sistema', detalle });
    }
    return { ...recuentos, archivos };
  });
}
module.exports = { borrarCaducados };
