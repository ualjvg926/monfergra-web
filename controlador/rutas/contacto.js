const router = require('express').Router();
const { limitar } = require('../middleware/limite');
router.post('/', limitar('contacto', 5, 10 * 60 * 1000), require('../controladores/contactoControlador').crear);
module.exports = router;
