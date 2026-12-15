// anotar(datos) -> Promise<void>. Un resultado por destinatario, sin cuerpo ni adjuntos.
const bd = require('./conexion');
const recortar = (valor, max) => Array.from(String(valor)).slice(0, max).join('');

async function anotar({ tipo = 'otro', destinatario, asunto, modo, enviado, motivo,
  pedidoId = null, solicitudId = null, documentoId = null }) {
  const insertar = (ids) => bd.query(
    `INSERT INTO correo_enviado (tipo, destinatario, asunto, modo, enviado, motivo, pedido_id, solicitud_id, documento_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [recortar(tipo, 30), recortar(destinatario, 150), recortar(asunto, 200), modo, enviado ? 1 : 0,
     motivo == null ? null : recortar(motivo, 255), ...ids]);
  try { await insertar([pedidoId, solicitudId, documentoId]); }
  catch (e) {
    // El origen puede haberse borrado mientras se entregaba el mensaje.
    if (e.code !== 'ER_NO_REFERENCED_ROW_2') throw e;
    await insertar([null, null, null]);
  }
}

module.exports = { anotar };
