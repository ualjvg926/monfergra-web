const router = require('express').Router();
const c = require('../controladores/carritoControlador');
router.get('/', c.ver);
router.post('/', c.anadir);
router.delete('/:id', c.quitar);
module.exports = router;
