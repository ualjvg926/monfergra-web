// Chat del visitante (público, identificado por su sesión).
const router = require('express').Router();
const c = require('../controladores/chatControlador');
router.get('/mensajes', c.misMensajes);
router.post('/mensajes', c.enviarVisitante);
module.exports = router;
