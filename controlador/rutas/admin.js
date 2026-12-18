// Todo lo que cuelga de /api/admin exige rol administrador.
const router = require('express').Router();
const { exigirRol } = require('../middleware/permisos');
const solicitudes = require('../controladores/adminSolicitudControlador');

router.use(exigirRol('administrador'));
router.get('/solicitudes', solicitudes.listar);
router.get('/solicitudes/:id/fotos/:orden', solicitudes.foto);
router.patch('/solicitudes/:id/confirmar', solicitudes.confirmar);
router.patch('/solicitudes/:id/rechazar', solicitudes.rechazar);
router.patch('/solicitudes/:id/devolver', solicitudes.devolver);
router.patch('/solicitudes/:id/completar', solicitudes.completar);
const documentos = require('../controladores/documentoControlador');
router.get('/solicitudes/:id/documento', documentos.adminCita);
router.get('/pedidos/:id/factura', documentos.adminFactura);
const chat = require('../controladores/chatControlador');
router.get('/chats', chat.listar);
router.get('/chats/:id/mensajes', chat.mensajes);
router.post('/chats/:id/mensajes', chat.responder);
const contactos = require('../controladores/contactoControlador');
router.get('/contactos', contactos.adminListar);
router.patch('/contactos/:id/respondido', contactos.adminRespondido);
const encuestas = require('../controladores/encuestaControlador');
router.get('/encuestas', encuestas.adminListar);
router.patch('/encuestas/:id', encuestas.adminPublicar);
// Cada servicio tiene página y formulario propios y data-servicio usa su nombre como clave.
// Por eso solo se lista y cambia el importe, sin altas, bajas ni renombrados.
const servicios = require('../controladores/servicioControlador');
router.get('/servicios', servicios.adminListar);
router.patch('/servicios/:id', servicios.cambiarImporte);
const ofertas = require('../controladores/ofertaControlador');
router.get('/ofertas', ofertas.adminListar);
router.post('/ofertas', ofertas.crear);
router.put('/ofertas/:id', ofertas.actualizar);
router.patch('/ofertas/:id/activa', ofertas.cambiarActiva);
router.delete('/ofertas/:id', ofertas.eliminar);
const obras = require('../controladores/obraControlador');
router.get('/obras', obras.listar);
router.post('/obras', obras.crear);
router.put('/obras/:id', obras.actualizar);
router.delete('/obras/:id', obras.eliminar);
const historicos = require('../controladores/historicoControlador');
router.get('/historicos/presupuestos', historicos.presupuestos);
router.get('/historicos/pagos', historicos.pagos);
module.exports = router;
