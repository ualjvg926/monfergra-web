const router = require('express').Router();
const { limitar } = require('../middleware/limite');
router.post('/', limitar('contacto', { porSesion: 5, porIp: 20, ventanaMs: 10 * 60 * 1000 }),
  require('../controladores/contactoControlador').crear);
module.exports = router;
