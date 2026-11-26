const router = require('express').Router();
const c = require('../controladores/pedidoControlador');
router.post('/', c.crear);
router.get('/:id', c.ver);
module.exports = router;
