// Pagos. De momento SOLO pasarela simulada (PASARELA=simulada en .env, nunca en producción).
// Para la pasarela real: sustituir cobrar() por la llamada a la pasarela elegida y confirmar
// el resultado en el servidor; el resto del flujo no cambia.
const crypto = require('crypto');
const pagos = require('../modelos/pagoModelo');
const pedidos = require('../modelos/pedidoModelo');
const { exito, fallo, invalido } = require('../respuestas');

const modo = () => process.env.PASARELA || (process.env.NODE_ENV === 'production' ? 'ninguna' : 'simulada');

// Simulación de cobro: acepta salvo que se pida expresamente 'rechazado'
function cobrar(resultadoPedido) {
  return {
    estado: resultadoPedido === 'rechazado' ? 'rechazado' : 'aceptado',
    numeroOperacion: 'SIM-' + crypto.randomBytes(5).toString('hex').toUpperCase()
  };
}

// POST /api/pagos   { pedido_id, resultado? }   resultado: 'aceptado' | 'rechazado' (solo simulado)
exports.crear = async (req, res) => {
  try {
    if (modo() !== 'simulada') return fallo(res, 'La pasarela de pago no está configurada', 501);
    const pedidoId = Number(req.body.pedido_id);
    if (!Number.isInteger(pedidoId) || pedidoId !== req.session.pedidoId)
      return fallo(res, 'Pedido no encontrado', 404);
    const resultado = req.body.resultado;
    if (resultado !== undefined && !['aceptado', 'rechazado'].includes(resultado))
      return invalido(res, { resultado: 'El resultado debe ser aceptado o rechazado.' });

    const pedido = await pedidos.buscarPorId(pedidoId);
    if (!pedido) return fallo(res, 'Pedido no encontrado', 404);
    const { estado, numeroOperacion } = cobrar(resultado);
    // El importe sale siempre del pedido guardado, nunca de la petición
    const pago = await pagos.registrar({ pedidoId, importe: pedido.total, numeroOperacion, estado });
    if (!pago) return fallo(res, 'Este pedido ya no admite pagos', 409);
    exito(res, pago, 201);
  } catch (e) { console.error(e); fallo(res, 'No se pudo procesar el pago'); }
};

// GET /api/pagos/:id   (solo el visitante dueño del pedido, en su sesión)
exports.ver = async (req, res) => {
  try {
    const pago = await pagos.buscarPorId(Number(req.params.id));
    if (!pago || pago.pedido_id !== req.session.pedidoId) return fallo(res, 'Pago no encontrado', 404);
    exito(res, pago);
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el pago'); }
};
