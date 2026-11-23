const router = require('express').Router();
router.get('/', require('../controladores/servicioControlador').listar);
module.exports = router;
