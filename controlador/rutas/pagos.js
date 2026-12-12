const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/pagoControlador');
// Freno contra pagos en masa (un pago aceptado envía un correo): cuentan los registrados, aceptados o rechazados
router.post('/', limitar('pago', { porSesion: 10, porIp: 30, ventanaMs: 60 * 60 * 1000,
  mensaje: 'Has intentado pagar demasiadas veces seguidas. Inténtalo más tarde.' }), c.crear);
router.get('/:id', c.ver);
module.exports = router;
