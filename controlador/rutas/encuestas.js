const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/encuestaControlador');
router.get('/resumen', c.resumen);
router.get('/publicadas', c.publicadas);
router.post('/', limitar('encuesta', { porSesion: 3, porIp: 15, ventanaMs: 10 * 60 * 1000 }), c.crear);
module.exports = router;
