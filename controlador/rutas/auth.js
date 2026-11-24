const router = require('express').Router();
const c = require('../controladores/authControlador');
router.post('/admin/login', c.loginAdmin);
router.post('/logout', c.logout);
router.get('/yo', c.yo);
module.exports = router;
