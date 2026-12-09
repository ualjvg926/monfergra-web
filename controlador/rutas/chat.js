// Chat del visitante (público, identificado por su sesión).
const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/chatControlador');
router.get('/mensajes', c.misMensajes);
router.post('/mensajes', limitar('chat', { porSesion: 10, porIp: 30, ventanaMs: 60 * 1000,
  mensaje: 'Estás enviando demasiados mensajes. Espera un minuto.' }), c.enviarVisitante);
module.exports = router;
