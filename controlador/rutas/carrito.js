const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/carritoControlador');
const DIEZ_MINUTOS = 10 * 60 * 1000;
router.get('/', c.ver);
router.post('/', limitar('carrito', { porIp: 60, ventanaMs: DIEZ_MINUTOS,
  mensaje: 'Has añadido demasiadas solicitudes seguidas. Inténtalo más tarde.' }), c.anadir);
router.post('/:id/fotos', limitar('fotos', { porIp: 20, ventanaMs: DIEZ_MINUTOS,
  mensaje: 'Has subido demasiadas fotos seguidas. Inténtalo más tarde.' }), c.subirFotos);
router.delete('/:id', c.quitar);
module.exports = router;
