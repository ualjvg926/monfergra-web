const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/pedidoControlador');
// Freno contra pedidos en masa (cada uno guarda datos personales y puede llevar fotos): cuentan los creados
router.post('/', limitar('pedido', { porSesion: 5, porIp: 20, ventanaMs: 60 * 60 * 1000,
  mensaje: 'Has hecho demasiados pedidos seguidos. Inténtalo más tarde.' }), c.crear);
router.get('/', c.listar);
router.get('/:id', c.ver);
router.get('/:id/factura', require('../controladores/documentoControlador').facturaDePedido);
module.exports = router;
