// MODELO de documento (tabla documento: presupuesto | factura). Único sitio con SQL de documentos.
// Si cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   crear({ tipo, solicitudId, pedidoId, emitidoPor }) -> { id, tipo, numero, ruta_pdf, fecha_emision }
//     Un solo documento de cada tipo por pedido y por solicitud: lo garantizan las claves únicas
//     uq_documento_pedido (tipo, pedido_id) y uq_documento_solicitud (tipo, solicitud_id). Si ya existe, la base
//     rechaza el segundo con ER_DUP_ENTRY (ver documentoControlador.emitir).
//     Reserva el número (FAC-2026-000007 / PRE-2026-000012, a partir del id) y la ruta 'documentos/<numero>.pdf'.
//   borrar(id)
//   buscarPorOrigen(tipo, { pedidoId | solicitudId }) -> fila | null
//   buscarPorId(id) -> fila | null
//   delVisitante(visitanteId) -> [ fila ]   documentos de sus pedidos y solicitudes, más recientes primero
//   deVisitante(id, visitanteId) -> fila | null   (solo si es de ese visitante)
//     fila = { id, tipo, numero, solicitud_id, pedido_id, ruta_pdf, fecha_emision }
const crypto = require('crypto');
const bd = require('./conexion');

const COLUMNAS = 'd.id, d.tipo, d.numero, d.solicitud_id, d.pedido_id, d.ruta_pdf, d.fecha_emision';
const PREFIJO = { factura: 'FAC', presupuesto: 'PRE' };

async function crear({ tipo, solicitudId = null, pedidoId = null, emitidoPor = null }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    // El número definitivo depende del id: primero se reserva con uno provisional y único
    const [r] = await con.query(
      `INSERT INTO documento (tipo, numero, solicitud_id, pedido_id, ruta_pdf, emitido_por) VALUES (?, ?, ?, ?, '', ?)`,
      [tipo, `TMP-${crypto.randomBytes(8).toString('hex')}`, solicitudId, pedidoId, emitidoPor]);
    const [[f]] = await con.query('SELECT YEAR(fecha_emision) AS anio, fecha_emision FROM documento WHERE id = ?', [r.insertId]);
    const numero = `${PREFIJO[tipo]}-${f.anio}-${String(r.insertId).padStart(6, '0')}`;
    const ruta = `documentos/${numero}.pdf`;
    await con.query('UPDATE documento SET numero = ?, ruta_pdf = ? WHERE id = ?', [numero, ruta, r.insertId]);
    await con.commit();
    return { id: r.insertId, tipo, numero, ruta_pdf: ruta, fecha_emision: f.fecha_emision };
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

async function borrar(id) { await bd.query('DELETE FROM documento WHERE id = ?', [id]); }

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

const DEL_VISITANTE = `
  FROM documento d
  LEFT JOIN pedido p1 ON p1.id = d.pedido_id
  LEFT JOIN solicitud s ON s.id = d.solicitud_id
  LEFT JOIN pedido p2 ON p2.id = s.pedido_id
  WHERE (p1.visitante_id = ? OR p2.visitante_id = ?)`;

async function delVisitante(visitanteId) {
  const [f] = await bd.query(`SELECT ${COLUMNAS} ${DEL_VISITANTE} ORDER BY d.fecha_emision DESC, d.id DESC`,
    [visitanteId, visitanteId]);
  return f;
}

async function deVisitante(id, visitanteId) {
  const [f] = await bd.query(`SELECT ${COLUMNAS} ${DEL_VISITANTE} AND d.id = ?`, [visitanteId, visitanteId, id]);
  return f[0] || null;
}
module.exports = { crear, borrar, buscarPorOrigen, buscarPorId, delVisitante, deVisitante };
