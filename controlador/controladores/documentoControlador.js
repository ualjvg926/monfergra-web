// Documentos PDF: el justificante de pago (tipo «factura» en la base) se emite al aceptarse el pago y la confirmación de cita
// al confirmarla el administrador. Cada documento se genera UNA vez, se guarda en subidas/documentos/ con su
// número (FAC-2026-000007, PRE-2026-000012) y se envía por correo al cliente si el correo está configurado.
// Los PDF solo salen por las rutas de este controlador, que comprueban de quién es cada documento.
const documentos = require('../modelos/documentoModelo');
const pedidos = require('../modelos/pedidoModelo');
const solicitudes = require('../modelos/solicitudModelo');
const almacen = require('../almacen/documentos');
const maqueta = require('../logica/documentos');
const correo = require('../logica/correo');
const { pedidoPropio } = require('./pedidoControlador');
const { entero } = require('../validadores/comun');
const { registrar } = require('../logica/registro');
const { exito, fallo } = require('../respuestas');

// Documentos que se están emitiendo ahora mismo (clave -> promesa): dos peticiones a la vez no crean dos
const emitiendo = new Map();
function una(clave, trabajo) {
  if (!emitiendo.has(clave)) emitiendo.set(clave, trabajo().finally(() => emitiendo.delete(clave)));
  return emitiendo.get(clave);
}

// Crea el documento en la base y su PDF en disco. Si el PDF no se puede guardar, no queda fila huérfana.
async function emitir({ tipo, origen, emitidoPor, importe, maquetar }) {
  let documento = await documentos.buscarPorOrigen(tipo, origen);
  let creado = !documento;
  if (creado) {
    try { documento = await documentos.crear({ tipo, ...origen, emitidoPor, importe }); }
    catch (e) {
      // Las claves únicas del modelo, (tipo, pedido_id) y (tipo, solicitud_id), hacen que si otro proceso se ha
      // adelantado la base rechace el segundo documento: se usa el suyo y no se envían correos repetidos.
      // («una» solo evita los dobles dentro de este proceso.)
      const suyo = e.code === 'ER_DUP_ENTRY' && await documentos.buscarPorOrigen(tipo, origen);
      if (!suyo) throw e;
      documento = suyo;
      creado = false;
    }
  }
  if (!creado && await almacen.existe(documento.ruta_pdf)) return { documento, creado, buffer: null };
  const buffer = maquetar(documento);
  try { await almacen.guardar(documento.ruta_pdf, buffer); }
  catch (e) { if (creado) await documentos.anular(documento.id); throw e; }
  return { documento, creado, buffer };
}

const { sumar } = require('../logica/importes');
const euros = maqueta.euros;
const FIRMA = '\nUn saludo,\nMONFERGRA S.L.\n';

// ---------- Justificante de pago (pedido pagado; tipo «factura» en la base) ----------
// En pagos migrados la v1 solo identificaba las simulaciones por su número de operación.
const pagoSimulado = (pago) => Boolean(pago.simulado) || String(pago.numero_operacion || '').startsWith('SIM-');

// Devuelve null si el pedido no tiene un pago aceptado.
function emitirFactura(pedidoId) {
  return una(`factura:${pedidoId}`, async () => {
    const completos = await pedidos.datosParaDocumento(pedidoId);
    const pago = completos?.pagos.find((p) => p.estado === 'aceptado');
    if (!pago) return null;
    // Un rechazo posterior al pago no implica una devolución.
    const lineas = completos.solicitudes.filter((s) => s.cobrada);
    if (sumar(lineas.map((s) => s.importe)) !== sumar([pago.importe]))
      registrar(new Error('El desglose del justificante no coincide con el pago del pedido ' + pedidoId));
    const datos = { ...completos, solicitudes: lineas };
    const r = await emitir({
      tipo: 'factura', origen: { pedidoId }, importe: pago.importe,
      maquetar: (d) => maqueta.justificante({
        numero: d.numero, fechaEmision: d.fecha_emision, pedido: datos.pedido, visitante: datos.visitante,
        solicitudes: datos.solicitudes, pago, simulado: pagoSimulado(pago)
      })
    });
    return { ...r, datos, pago };
  });
}

// Tras un pago aceptado: factura y correos. Los correos no se esperan (SMTP puede tardar).
async function alPagar(pedidoId) {
  const r = await emitirFactura(pedidoId);
  if (!r?.creado) return r;
  const { documento, datos, pago, buffer } = r;
  const simulado = pagoSimulado(pago);
  correo.enviar({
    tipo: 'justificante', pedidoId, documentoId: documento.id, para: datos.visitante.correo,
    asunto: `Justificante de pago · pedido nº ${datos.pedido.id}`,
    texto: `Hola ${datos.visitante.nombre}:\n\nHemos recibido el pago de ${euros(pago.importe)} del pedido nº ${datos.pedido.id}.\n`
      + `Adjuntamos el justificante (${documento.numero}) en PDF.\n`
      + (simulado ? '\nEs un pago de pruebas: no se ha hecho ningún cargo real y el justificante no tiene validez fiscal.\n' : '')
      + `\nTe contactaremos para confirmar la fecha de tu solicitud.${FIRMA}`,
    adjuntos: [{ nombre: `${documento.numero}.pdf`, tipo: 'application/pdf', contenido: buffer }]
  });
  correo.avisarEquipo({
    tipo: 'aviso_pago', pedidoId, documentoId: documento.id,
    asunto: `Pedido nº ${datos.pedido.id} pagado`,
    texto: `Pedido nº ${datos.pedido.id} pagado: ${euros(pago.importe)}.\nCliente: ${datos.visitante.nombre} <${datos.visitante.correo}>.\n`
      + datos.solicitudes.map((s) => `- Solicitud nº ${s.id}: ${maqueta.concepto(s)}`).join('\n')
  });
  return r;
}

// ---------- Confirmación de cita (solicitud confirmada) ----------
function emitirCita(solicitudId) {
  return una(`cita:${solicitudId}`, async () => {
    const s = await solicitudes.buscarPorId(solicitudId);
    if (!s || !['confirmada', 'completada'].includes(s.estado)) return null;
    const r = await emitir({
      tipo: 'presupuesto', origen: { solicitudId }, emitidoPor: s.confirmada_por,
      maquetar: (d) => maqueta.cita({ numero: d.numero, fechaEmision: d.fecha_emision, solicitud: s })
    });
    return { ...r, solicitud: s };
  });
}

// Tras confirmar: documento y correo al contacto de la solicitud
async function alConfirmar(solicitudId) {
  const r = await emitirCita(solicitudId);
  if (!r?.creado) return r;
  const { documento, solicitud: s, buffer } = r;
  const presupuesto = s.tipo_solicitud === 'presupuesto';
  const cuando = presupuesto
    ? `Visita técnica: ${maqueta.fechaES(s.fecha_hora_visita)} a las ${maqueta.horaES(s.fecha_hora_visita)}.\nLocalidad: ${s.localidad}.`
    : `Piscina: ${s.direccion_piscina}.\nDel ${maqueta.fechaES(s.fecha_inicio)} al ${maqueta.fechaES(s.fecha_fin)}, ${s.horario}.`;
  correo.enviar({
    para: s.visitante_correo,
    tipo: 'cita', pedidoId: s.pedido_id, solicitudId: s.id, documentoId: documento.id,
    asunto: presupuesto ? `Cita confirmada · solicitud nº ${s.id}` : `Reserva confirmada · solicitud nº ${s.id}`,
    texto: `Hola ${s.visitante_nombre}:\n\nHemos confirmado tu solicitud nº ${s.id} (${s.servicio}).\n${cuando}\n\n`
      + `Adjuntamos el documento de confirmación (${documento.numero}) en PDF.${FIRMA}`,
    adjuntos: [{ nombre: `${documento.numero}.pdf`, tipo: 'application/pdf', contenido: buffer }]
  });
  return r;
}

// Aviso al cliente cuando se rechaza su solicitud (sin documento)
function alRechazar(s) {
  correo.enviar({
    para: s.visitante_correo,
    tipo: 'aviso_rechazo', pedidoId: s.pedido_id, solicitudId: s.id,
    asunto: `Solicitud nº ${s.id} rechazada`,
    texto: `Hola ${s.visitante_nombre}:\n\nTu solicitud nº ${s.id} (${s.servicio}) no ha podido confirmarse.\n`
      + `Si tienes dudas, contacta con nosotros.${FIRMA}`
  });
}

// ---------- Descargas ----------
// Envía el PDF; false si no está en disco
const servir = (res, documento) => almacen.enviar(res, documento.ruta_pdf, `${documento.numero}.pdf`);

async function servirFactura(res, pedidoId) {
  const r = await emitirFactura(pedidoId); // si falta (pago aceptado sin documento), se emite ahora
  if (!r) return fallo(res, 'Este pedido todavía no tiene justificante de pago: no hay un pago aceptado.', 409);
  if (!await servir(res, r.documento)) fallo(res, 'Documento no encontrado', 404);
}

// GET /api/pedidos/:id/factura   (quien hizo el pedido: su sesión o su cuenta de cliente)
exports.facturaDePedido = async (req, res) => {
  try {
    const pedido = await pedidoPropio(req, entero(req.params.id));
    if (!pedido) return fallo(res, 'Pedido no encontrado', 404);
    await servirFactura(res, pedido.id);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el documento'); }
};

// GET /api/admin/pedidos/:id/factura
exports.adminFactura = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !await pedidos.buscarPorId(id)) return fallo(res, 'Pedido no encontrado', 404);
    await servirFactura(res, id);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el documento'); }
};

// GET /api/admin/solicitudes/:id/documento   (confirmación de cita de una solicitud confirmada)
exports.adminCita = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !await solicitudes.buscarPorId(id)) return fallo(res, 'Solicitud no encontrada', 404);
    const r = await emitirCita(id);
    if (!r) return fallo(res, 'La solicitud todavía no está confirmada.', 409);
    if (!await servir(res, r.documento)) fallo(res, 'Documento no encontrado', 404);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el documento'); }
};

// ---------- Mi área (cliente) ----------
const publico = (d) => ({
  id: d.id, tipo: d.tipo, numero: d.numero, fecha_emision: d.fecha_emision,
  pedido_id: d.pedido_id, solicitud_id: d.solicitud_id, servicios: d.servicios, url: `/api/mi/documentos/${d.id}/pdf`
});

// GET /api/mi/documentos
exports.misDocumentos = async (req, res) => {
  try {
    exito(res, (await documentos.delCliente(req.session.usuario.id)).map(publico));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer los documentos'); }
};

// GET /api/mi/documentos/:id/pdf
exports.miDocumento = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const documento = id && await documentos.deCliente(id, req.session.usuario.id);
    if (!documento || !await servir(res, documento)) fallo(res, 'Documento no encontrado', 404);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el documento'); }
};

exports.alPagar = alPagar;
exports.alConfirmar = alConfirmar;
exports.alRechazar = alRechazar;
exports.emitirFactura = emitirFactura;
exports.emitirCita = emitirCita;
