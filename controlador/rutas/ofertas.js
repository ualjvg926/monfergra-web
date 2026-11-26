const router = require('express').Router();
router.get('/activas', require('../controladores/ofertaControlador').activas);
module.exports = router;
