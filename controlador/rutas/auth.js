const router = require('express').Router();
const { limitar } = require('../middleware/limite');
const c = require('../controladores/authControlador');
router.post('/admin/login', c.loginAdmin);
router.post('/login', c.loginCliente);
router.post('/registro', limitar('registro', { porIp: 5, ventanaMs: 60 * 60 * 1000,
  mensaje: 'Has creado demasiadas cuentas seguidas. Inténtalo más tarde.' }), c.registro);
router.post('/logout', c.logout);
router.get('/yo', c.yo);
module.exports = router;
