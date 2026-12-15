// MODELO de pago. Único sitio con SQL de pagos. Si cambia el modelo, solo se sustituye
// el cuerpo de estas funciones manteniendo lo que reciben y devuelven:
//   registrar({ pedidoId, numeroOperacion, estado, importeConfirmado, simulado }) -> pago | null | SIN_IMPORTE | IMPORTE_CERO
//     Si el total difiere del confirmado, devuelve { cambiado: true, importe } sin registrar el pago.
//     Transacción con el pedido bloqueado. Devuelve null si el pedido NO está 'pendiente_pago'
//     (ya pagado o cancelado). El importe se calcula aquí, dentro de la transacción: la suma de las
//     solicitudes del pedido que NO están rechazadas. Si no queda ninguna, devuelve SIN_IMPORTE y no
//     registra nada; si suman 0 € (una oferta del 100 % de antes), IMPORTE_CERO: una pasarela no cobra 0 €.
//     Si estado = 'aceptado', el pedido pasa a 'pagado'.
//   buscarPorId(id) -> { id, pedido_id, numero_operacion, importe, fecha, estado, pedido_estado } | null
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { sumar } = require('../logica/importes');
const { parecido } = require('./buscar');

const SELECT = `
  SELECT p.id, p.pedido_id, p.numero_operacion, p.importe, p.fecha, p.estado, pe.estado AS pedido_estado
  FROM pago p JOIN pedido pe ON pe.id = p.pedido_id`;

const SIN_IMPORTE = 'sin_importe', IMPORTE_CERO = 'importe_cero';

async function registrar({ pedidoId, numeroOperacion, estado, importeConfirmado, simulado }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [pe] = await con.query('SELECT estado, cliente_id FROM pedido WHERE id = ? FOR UPDATE', [pedidoId]);
    if (!pe[0] || pe[0].estado !== 'pendiente_pago') { await con.rollback(); return null; }
    // Las líneas también se bloquean: un rechazo a la vez espera a que termine el pago
    const [lineas] = await con.query(
      "SELECT importe FROM solicitud WHERE pedido_id = ? AND estado <> 'rechazada' FOR UPDATE", [pedidoId]);
    if (!lineas.length) { await con.rollback(); return SIN_IMPORTE; }
    const importe = sumar(lineas.map((l) => l.importe)); // en céntimos enteros, sin errores de redondeo
    if (Number(importe) <= 0) { await con.rollback(); return IMPORTE_CERO; }
    if (sumar([importeConfirmado]) !== importe) {
      await con.rollback();
      return { cambiado: true, importe };
    }
    const [r] = await con.query(
      'INSERT INTO pago (pedido_id, numero_operacion, importe, estado, simulado) VALUES (?, ?, ?, ?, ?)',
      [pedidoId, numeroOperacion, importe, estado, simulado ? 1 : 0]);
    const clienteId = pe[0].cliente_id;
    if (estado === 'aceptado') {
      await con.query("UPDATE pedido SET estado = 'pagado', fecha_pago = NOW() WHERE id = ?", [pedidoId]);
      await con.query("UPDATE solicitud SET cobrada = 1 WHERE pedido_id = ? AND estado <> 'rechazada'", [pedidoId]);
      await actividad.anotar(con, { clienteId, accion: 'pedido.pagar', entidad: 'pedido', entidadId: pedidoId, detalle: importe });
    } else {
      await actividad.anotar(con, { clienteId, accion: 'pago.rechazar', entidad: 'pago', entidadId: r.insertId, detalle: importe });
    }
    await con.commit();
    return buscarPorId(r.insertId);
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

async function buscarPorId(id) {
  const [f] = await bd.query(`${SELECT} WHERE p.id = ?`, [id]);
  return f[0] || null;
}
// Histórico de pagos y compras con filtros y paginación.
//   historico({ estado?, texto?, desde?, hasta?, limite, offset }) -> { filas, total, suma }
//   suma = importe total (texto con 2 decimales) de los pagos ACEPTADOS que cumplen el filtro, de todas las páginas
//   fila: { id, pedido_id, numero_operacion, importe, fecha, estado, pedido_estado, visitante_nombre, visitante_correo }
//     visitante_nombre y visitante_correo: titular y correo de facturación del pedido (pedido.factura_*).
async function historico({ estado, texto, desde, hasta, limite, offset }) {
  const cond = ['1 = 1'], params = [];
  if (estado) { cond.push('p.estado = ?'); params.push(estado); }
  if (texto) {
    cond.push(`(p.pedido_id = ? OR p.numero_operacion LIKE ? ESCAPE '!'
      OR pe.factura_nombre LIKE ? ESCAPE '!' OR pe.factura_correo LIKE ? ESCAPE '!')`);
    const numero = Number.isSafeInteger(Number(texto)) ? Number(texto) : 0; // nº de pedido
    params.push(numero, parecido(texto), parecido(texto), parecido(texto));
  }
  if (desde) { cond.push('DATE(p.fecha) >= ?'); params.push(desde); }
  if (hasta) { cond.push('DATE(p.fecha) <= ?'); params.push(hasta); }
  const where = cond.join(' AND ');
  const DESDE = `FROM pago p JOIN pedido pe ON pe.id = p.pedido_id`;
  const [filas] = await bd.query(
    `SELECT p.id, p.pedido_id, p.numero_operacion, p.importe, p.fecha, p.estado, pe.estado AS pedido_estado,
            pe.factura_nombre AS visitante_nombre,
            pe.factura_correo AS visitante_correo
     ${DESDE} WHERE ${where} ORDER BY p.fecha DESC, p.id DESC LIMIT ? OFFSET ?`, [...params, limite, offset]);
  const [t] = await bd.query(
    `SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN p.estado = 'aceptado' THEN p.importe ELSE 0 END), 0) AS suma
     ${DESDE} WHERE ${where}`, params);
  return { filas, total: t[0].n, suma: Number(t[0].suma).toFixed(2) };
}
module.exports = { registrar, buscarPorId, historico, SIN_IMPORTE, IMPORTE_CERO };
