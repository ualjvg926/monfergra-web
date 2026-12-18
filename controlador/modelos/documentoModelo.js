// MODELO de documento (tabla documento: presupuesto | factura). Único sitio con SQL de documentos.
// Si cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   crear({ tipo, solicitudId, pedidoId, emitidoPor, importe? }) -> { id, tipo, numero, ruta_pdf, fecha_emision }
//     Un solo documento de cada tipo por pedido y por solicitud: lo garantizan las claves únicas
//     uq_documento_pedido (tipo, pedido_id) y uq_documento_solicitud (tipo, solicitud_id). Si ya existe, la base
//     rechaza el segundo con ER_DUP_ENTRY (ver documentoControlador.emitir).
//     Reserva el número (FAC-2026-000007 / PRE-2026-000012, por tipo y año) y la ruta 'documentos/<numero>.pdf'.
//   anular(id) -> anota el fallo de guardado y elimina la fila sin reutilizar el número
//   buscarPorOrigen(tipo, { pedidoId | solicitudId }) -> fila | null
//   buscarPorId(id) -> fila | null
//   delCliente(clienteId) -> [ fila con servicios ]   documentos de sus pedidos y solicitudes, más recientes primero
//   deCliente(id, clienteId) -> fila | null   (solo si es de ese cliente)
//     fila = { id, tipo, numero, solicitud_id, pedido_id, ruta_pdf, fecha_emision }
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');

const COLUMNAS = 'd.id, d.tipo, d.numero, d.solicitud_id, d.pedido_id, d.ruta_pdf, d.fecha_emision';
const PREFIJO = { factura: 'FAC', presupuesto: 'PRE' };

async function crear({ tipo, solicitudId = null, pedidoId = null, emitidoPor = null, importe = null }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    // Una sola fecha para la serie y la emisión, incluso si cambia el año mientras se espera.
    const [[f]] = await con.query('SELECT NOW() AS fecha_emision, YEAR(NOW()) AS anio');
    await con.query(
      `INSERT INTO contador_documento (tipo, anio, ultimo) VALUES (?, ?, LAST_INSERT_ID(1))
       ON DUPLICATE KEY UPDATE ultimo = LAST_INSERT_ID(ultimo + 1)`, [tipo, f.anio]);
    const [[{ secuencia }]] = await con.query('SELECT LAST_INSERT_ID() AS secuencia');
    const numero = `${PREFIJO[tipo]}-${f.anio}-${String(secuencia).padStart(6, '0')}`;
    const ruta = `documentos/${numero}.pdf`;
    const [r] = await con.query(
      `INSERT INTO documento (tipo, numero, solicitud_id, pedido_id, ruta_pdf, emitido_por, fecha_emision, anio, secuencia, importe)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tipo, numero, solicitudId, pedidoId, ruta, emitidoPor, f.fecha_emision, f.anio, secuencia, importe]);
    await actividad.anotar(con, { administradorId: emitidoPor, accion: 'documento.emitir', entidad: 'documento', entidadId: r.insertId });
    await con.commit();
    return { id: r.insertId, tipo, numero, ruta_pdf: ruta, fecha_emision: f.fecha_emision };
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

async function anular(id) {
  await transaccion(async (con) => {
    const [[doc]] = await con.query('SELECT numero, tipo FROM documento WHERE id = ? FOR UPDATE', [id]);
    if (!doc) return;
    await actividad.anotar(con, { accion: 'documento.anular', entidad: 'documento', entidadId: id,
      detalle: `numero=${doc.numero} motivo=fallo_pdf` });
    await con.query('DELETE FROM documento WHERE id = ?', [id]);
  });
}

async function buscarPorOrigen(tipo, { pedidoId, solicitudId }) {
  const [f] = pedidoId
    ? await bd.query(`SELECT ${COLUMNAS} FROM documento d WHERE d.tipo = ? AND d.pedido_id = ? LIMIT 1`, [tipo, pedidoId])
    : await bd.query(`SELECT ${COLUMNAS} FROM documento d WHERE d.tipo = ? AND d.solicitud_id = ? LIMIT 1`, [tipo, solicitudId]);
  return f[0] || null;
}

async function buscarPorId(id) {
  const [f] = await bd.query(`SELECT ${COLUMNAS} FROM documento d WHERE d.id = ?`, [id]);
  return f[0] || null;
}

const DEL_CLIENTE = `
  FROM documento d
  LEFT JOIN pedido p1 ON p1.id = d.pedido_id
  LEFT JOIN solicitud s ON s.id = d.solicitud_id
  LEFT JOIN pedido p2 ON p2.id = s.pedido_id
  WHERE (p1.cliente_id = ? OR p2.cliente_id = ?)`;

async function delCliente(clienteId) {
  // Una cita corresponde a una solicitud. Para el justificante solo cuentan las líneas cobradas.
  const [filas] = await bd.query(`
    SELECT DISTINCT ${COLUMNAS}, sv.nombre AS servicio
    FROM documento d
    LEFT JOIN solicitud cita ON cita.id = d.solicitud_id
    JOIN pedido p ON p.id = COALESCE(d.pedido_id, cita.pedido_id)
    LEFT JOIN solicitud cobro ON d.tipo = 'factura' AND cobro.pedido_id = p.id AND cobro.cobrada = 1
    LEFT JOIN servicio sv ON sv.id = COALESCE(cita.servicio_id, cobro.servicio_id)
    WHERE p.cliente_id = ?
    ORDER BY d.fecha_emision DESC, d.id DESC, sv.nombre`, [clienteId]);
  const documentos = new Map();
  for (const { servicio, ...d } of filas) {
    if (!documentos.has(d.id)) documentos.set(d.id, { ...d, servicios: [] });
    if (servicio) documentos.get(d.id).servicios.push(servicio);
  }
  return [...documentos.values()];
}

async function deCliente(id, clienteId) {
  const [f] = await bd.query(`SELECT ${COLUMNAS} ${DEL_CLIENTE} AND d.id = ?`, [clienteId, clienteId, id]);
  return f[0] || null;
}
module.exports = { crear, anular, buscarPorOrigen, buscarPorId, delCliente, deCliente };
