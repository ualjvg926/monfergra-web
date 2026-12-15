-- SOLICITUDES FICTICIAS solo para probar el panel de administración en local.
USE monfergra;
-- La semilla antigua no tenía direcciones de facturación. No se inventan.
INSERT IGNORE INTO pedido (id, estado, factura_nombre, factura_correo, factura_direccion, telefono, fecha_pago) VALUES
 (1, 'pagado', 'C. P. Las Palmeras', 'laspalmeras@ejemplo.es', '', '600111222', NOW()),
 (2, 'pagado', 'Admin. Fincas Sol', 'fincassol@ejemplo.es', '', '600333444', NOW()),
 (3, 'pagado', 'C. P. Las Palmeras', 'laspalmeras@ejemplo.es', '', '600111222', NOW());
INSERT IGNORE INTO solicitud
 (id, pedido_id, servicio_id, importe_base, importe, cobrada, contacto_nombre, contacto_correo, contacto_telefono)
SELECT id, id, CASE id WHEN 1 THEN 2 WHEN 2 THEN 1 ELSE 3 END, 50.00, 50.00, 1,
       factura_nombre, factura_correo, telefono FROM pedido WHERE id IN (1,2,3) ORDER BY id;
INSERT IGNORE INTO solicitud_presupuesto (solicitud_id, localidad, descripcion) VALUES
 (1, 'Roquetas de Mar', 'Revisar el cloro y la depuradora de la piscina.'),
 (2, 'Aguadulce', 'Reparar la avería del portal.');
INSERT IGNORE INTO solicitud_socorrismo (solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, horario) VALUES
 (3, 'C/ Mar 4, Aguadulce', '2027-07-01', '2027-08-31', '10:00-20:00');
-- Volver a dejarlas pendientes (para repetir las pruebas de confirmación)
UPDATE solicitud SET estado='pendiente', fecha_confirmacion=NULL, confirmada_por=NULL,
 fecha_rechazo=NULL, rechazada_por=NULL, fecha_completada=NULL, completada_por=NULL, cobrada=1 WHERE id IN (1,2,3);
UPDATE solicitud_presupuesto SET fecha_hora_visita=NULL WHERE solicitud_id IN (1,2);
