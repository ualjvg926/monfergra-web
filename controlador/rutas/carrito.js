const router = require('express').Router();
const { limitar, aLaVez } = require('../middleware/limite');
const c = require('../controladores/carritoControlador');
const DIEZ_MINUTOS = 10 * 60 * 1000, UNA_HORA = 60 * 60 * 1000;
router.get('/', c.ver);
router.post('/', limitar('carrito', { porIp: 60, ventanaMs: DIEZ_MINUTOS,
  mensaje: 'Has añadido demasiadas solicitudes seguidas. Inténtalo más tarde.' }), c.anadir);
// Fotos: 2 subidas a la vez por equipo y 10 por sesión y 30 por equipo cada hora, válidas o no
router.post('/:id/fotos',
  aLaVez('fotos', { porIp: 2, mensaje: 'Ya hay otra subida de fotos en marcha. Espera a que termine.' }),
  limitar('fotos', { porSesion: 10, porIp: 30, ventanaMs: UNA_HORA, contarFallidos: true,
    mensaje: 'Has subido demasiadas fotos seguidas. Inténtalo más tarde.' }),
  c.subirFotos);
router.delete('/:id', c.quitar);
module.exports = router;
