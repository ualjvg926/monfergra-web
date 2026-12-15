// Pagos. De momento SOLO pasarela simulada (ver logica/pasarela.js): en producción responde 501
// salvo que se active PASARELA_DEMO=si. Para la pasarela real: sustituir cobrar() por la llamada a la
// pasarela elegida y confirmar el resultado en el servidor; el resto del flujo no cambia.
const crypto = require('crypto');
const pagos = require('../modelos/pagoModelo');
const { pedidoPropio } = require('./pedidoControlador');
const documentos = require('./documentoControlador');
const { euros } = require('../logica/documentos');
const { simulada } = require('../logica/pasarela');
const { entero, texto } = require('../validadores/comun');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

// Simulación de cobro: acepta salvo que se pida expresamente 'rechazado'
function cobrar(resultadoPedido) {
  return {
    estado: resultadoPedido === 'rechazado' ? 'rechazado' : 'aceptado',
    numeroOperacion: 'SIM-' + crypto.randomBytes(5).toString('hex').toUpperCase()
  };
}

// POST /api/pagos   { pedido_id, importe, resultado? }   resultado: 'aceptado' | 'rechazado' (solo simulado)
exports.crear = async (req, res) => {
  try {
    if (!simulada()) return fallo(res, 'La pasarela de pago no está configurada', 501);
    const pedidoId = entero(req.body.pedido_id);
    const pedido = await pedidoPropio(req, pedidoId);
    if (!pedido) return fallo(res, 'Pedido no encontrado', 404);
    const resultado = req.body.resultado;
    if (resultado !== undefined && !['aceptado', 'rechazado'].includes(resultado))
      return invalido(res, { resultado: 'El resultado debe ser aceptado o rechazado.' });

    const importeConfirmado = texto(req.body.importe);
    if (req.body.importe == null || (typeof req.body.importe === 'string' && !importeConfirmado.trim()))
      return invalido(res, { importe: 'Falta el importe que has confirmado.' });
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(importeConfirmado))
      return invalido(res, { importe: 'El importe no es válido.' });

    const { estado, numeroOperacion } = cobrar(resultado);
    // El importe lo calcula el modelo con las solicitudes no rechazadas, nunca sale de la petición
    const pago = await pagos.registrar({ pedidoId, numeroOperacion, estado, importeConfirmado, simulado: simulada() });
    if (!pago) return fallo(res, 'Este pedido ya no admite pagos', 409);
    if (pago === pagos.SIN_IMPORTE)
      return fallo(res, 'No queda nada que pagar: todas las solicitudes del pedido están rechazadas', 409);
    if (pago === pagos.IMPORTE_CERO)
      return fallo(res, 'El total del pedido es 0,00 € y no se puede cobrar. Escríbenos y lo revisamos.', 409);
    if (pago.cambiado)
      return fallo(res, `El importe del pedido ha cambiado: ahora es ${euros(pago.importe)}. Revísalo y vuelve a confirmar el pago.`,
        409, { importe: pago.importe });
    if (pago.estado !== 'aceptado') return exito(res, pago, 201);
    // Pago aceptado: factura en PDF y correo al cliente. Si eso falla, el pago ya está hecho y no se deshace;
    // la factura se emite entonces al pedirla (GET /api/pedidos/:id/factura).
    await documentos.alPagar(pedidoId).catch(registrar);
    exito(res, { ...pago, factura_url: `/api/pedidos/${pedidoId}/factura` }, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo procesar el pago'); }
};

// GET /api/pagos/:id   (solo quien hizo el pedido: su sesión o su cuenta de cliente)
exports.ver = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const pago = id && await pagos.buscarPorId(id);
    if (!pago || !await pedidoPropio(req, pago.pedido_id)) return fallo(res, 'Pago no encontrado', 404);
    exito(res, pago);
  } catch (e) { registrar(e); fallo(res, 'No se pudo leer el pago'); }
};
