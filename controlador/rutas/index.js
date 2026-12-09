// Mapa de la API. Cada fichero de rutas/ agrupa un recurso.
const router = require('express').Router();
router.use('/servicios', require('./servicios'));
router.use('/carrito', require('./carrito'));
router.use('/pedidos', require('./pedidos'));
router.use('/pagos', require('./pagos'));
router.use('/contacto', require('./contacto'));
router.use('/encuestas', require('./encuestas'));
router.use('/ofertas', require('./ofertas'));
router.use('/obras', require('./obras'));
router.use('/chat', require('./chat'));
router.use('/auth', require('./auth'));
router.use('/mi', require('./mi'));
router.use('/admin', require('./admin'));
module.exports = router;
