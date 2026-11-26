-- SOLICITUDES FICTICIAS solo para probar el panel de administración en local.
USE monfergra;
SET FOREIGN_KEY_CHECKS=0;
REPLACE INTO visitante (id, nombre, correo, telefono) VALUES
 (1, 'C. P. Las Palmeras', 'laspalmeras@ejemplo.es', '600111222'),
 (2, 'Admin. Fincas Sol', 'fincassol@ejemplo.es', '600333444');
INSERT IGNORE INTO pedido (id, visitante_id, estado) VALUES (1, 1, 'pagado'), (2, 2, 'pagado'), (3, 1, 'pagado');
INSERT IGNORE INTO solicitud (id, pedido_id, servicio_id, importe, estado) VALUES
 (1, 1, 2, 50.00, 'pendiente'),
 (2, 2, 1, 50.00, 'pendiente'),
 (3, 3, 3, 50.00, 'pendiente');
REPLACE INTO solicitud_presupuesto (solicitud_id, localidad, descripcion) VALUES
 (1, 'Roquetas de Mar', 'Revisar el cloro y la depuradora de la piscina.'),
 (2, 'Aguadulce', 'Reparar la avería del portal.');
INSERT IGNORE INTO solicitud_socorrismo (solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, horario) VALUES
 (3, 'C/ Mar 4, Aguadulce', '2027-07-01', '2027-08-31', '10:00-20:00');
-- Volver a dejarlas pendientes (para repetir las pruebas de confirmación)
UPDATE solicitud SET estado='pendiente', fecha_confirmacion=NULL, confirmada_por=NULL WHERE id IN (1,2,3);
UPDATE solicitud_presupuesto SET fecha_hora_visita=NULL WHERE solicitud_id IN (1,2);
SET FOREIGN_KEY_CHECKS=1;
