// Mi área del cliente. Todo lo que cuelga de /api/mi exige rol cliente.
const router = require('express').Router();
const { exigirRol } = require('../middleware/permisos');
const cliente = require('../controladores/clienteControlador');
const pedidos = require('../controladores/pedidoControlador');
const documentos = require('../controladores/documentoControlador');

router.use(exigirRol('cliente'));
router.get('/datos', cliente.datos);
router.put('/datos', cliente.actualizarDatos);
router.put('/contrasena', cliente.cambiarContrasena);
router.get('/pedidos', pedidos.listar);
router.get('/solicitudes', cliente.solicitudes);
router.get('/documentos', documentos.misDocumentos);
router.get('/documentos/:id/pdf', documentos.miDocumento);
module.exports = router;
