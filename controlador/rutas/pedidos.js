const router = require('express').Router();
const c = require('../controladores/pedidoControlador');
router.post('/', c.crear);
router.get('/', c.listar);
router.get('/:id', c.ver);
router.get('/:id/factura', require('../controladores/documentoControlador').facturaDePedido);
module.exports = router;
