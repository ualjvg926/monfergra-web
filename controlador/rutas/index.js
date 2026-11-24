// Mapa de la API. Cada fichero de rutas/ agrupa un recurso.
const router = require('express').Router();
router.use('/servicios', require('./servicios'));
router.use('/carrito', require('./carrito'));
router.use('/auth', require('./auth'));
router.use('/admin', require('./admin'));
module.exports = router;
