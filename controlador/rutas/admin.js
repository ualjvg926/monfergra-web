// Todo lo que cuelga de /api/admin exige rol administrador.
const router = require('express').Router();
const { exigirRol } = require('../middleware/permisos');
const solicitudes = require('../controladores/adminSolicitudControlador');

router.use(exigirRol('administrador'));
router.get('/solicitudes', solicitudes.listar);
router.patch('/solicitudes/:id/confirmar', solicitudes.confirmar);
// Aquí irán: ofertas, obras, encuestas, whatsapp, históricos...
module.exports = router;
