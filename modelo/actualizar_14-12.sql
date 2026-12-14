-- MONFERGRA · Cambios del modelo del 14/12 para una base `monfergra` que ya existe (MariaDB 10.4+).
-- Una base nueva no lo necesita: monfergra.sql ya los incluye. Antes hay que haber importado actualizar_09-12.sql.
-- No borra nada y se puede importar varias veces (los avisos 1060 y 1061 dicen «esto ya estaba»).
-- En el alojamiento, cambia `USE monfergra;` por el nombre de la base o quita esa línea y elige la base en phpMyAdmin.
--
-- MySQL 8 no admite IF NOT EXISTS en ADD COLUMN ni en ADD UNIQUE KEY: quita todos los IF NOT EXISTS y
-- ejecuta el script una sola vez. Si se repite, los errores 1060 y 1061 significan lo mismo que aquí los avisos.

USE monfergra;

-- Correo opcional para la cabecera del administrador.
ALTER TABLE administrador ADD COLUMN IF NOT EXISTS correo varchar(150) DEFAULT NULL AFTER usuario;

-- C4. Los datos de facturación se guardan en cada pedido. Hasta ahora estaban solo en el visitante y un
-- pedido nuevo o el alta de una cuenta los sobrescribía. Los pedidos anteriores toman los datos actuales
-- del visitante: los que ya se sobrescribieron no se pueden recuperar.
ALTER TABLE pedido
  ADD COLUMN IF NOT EXISTS factura_nombre varchar(100) DEFAULT NULL AFTER estado,
  ADD COLUMN IF NOT EXISTS factura_correo varchar(150) DEFAULT NULL AFTER factura_nombre,
  ADD COLUMN IF NOT EXISTS factura_nif varchar(15) DEFAULT NULL AFTER factura_correo,
  ADD COLUMN IF NOT EXISTS factura_direccion varchar(255) DEFAULT NULL AFTER factura_nif;
UPDATE pedido p JOIN visitante v ON v.id = p.visitante_id
   SET p.factura_nombre = v.nombre, p.factura_correo = v.correo,
       p.factura_nif = v.nif, p.factura_direccion = v.direccion
 WHERE p.factura_nombre IS NULL;

-- I4. Cuándo se aceptaron la privacidad y las condiciones de la reserva. NULL: no consta (registros anteriores).
ALTER TABLE pedido           ADD COLUMN IF NOT EXISTS fecha_acepta_condiciones datetime DEFAULT NULL AFTER factura_direccion;
ALTER TABLE mensaje_contacto ADD COLUMN IF NOT EXISTS fecha_acepta_privacidad datetime DEFAULT NULL AFTER fecha_respuesta;
ALTER TABLE solicitud        ADD COLUMN IF NOT EXISTS fecha_acepta_privacidad datetime DEFAULT NULL AFTER contacto_telefono;
ALTER TABLE cliente          ADD COLUMN IF NOT EXISTS fecha_acepta_privacidad datetime DEFAULT NULL AFTER fecha_alta;

-- M3. timestamp no pasa de enero de 2038 y guarda la hora en UTC. datetime guarda la hora tal cual.
-- Al convertir, la hora se lee en la zona de la sesión: aquí se usa la de la web (Europe/Madrid).
-- Si la base no tiene cargadas las zonas horarias, se usa +01:00, que vale en invierno; en verano
-- (de finales de marzo a finales de octubre) cambia '+01:00' por '+02:00' antes de importar.
SET @zona := IF(CONVERT_TZ('2026-07-01 12:00:00','Europe/Madrid','+00:00') IS NULL, '+01:00', 'Europe/Madrid');
SET time_zone = @zona;
ALTER TABLE solicitud_presupuesto MODIFY fecha_hora_visita datetime DEFAULT NULL;

-- C1-b. Líneas rechazadas después del pago, de antes del 14/12.
-- Sin fecha parecían no cobradas. Si el único pago aceptado cubre todo, se usa su fecha.
-- Si cubre solo las vivas, no se cambia nada. El SELECT lista los demás casos para revisión manual.
UPDATE solicitud s
JOIN pedido p ON p.id = s.pedido_id
JOIN (SELECT pedido_id, MAX(importe) AS importe, MAX(fecha) AS fecha
        FROM pago WHERE estado = 'aceptado' GROUP BY pedido_id HAVING COUNT(*) = 1) a ON a.pedido_id = p.id
JOIN (SELECT pedido_id, SUM(importe) AS T_todas, SUM(IF(estado = 'rechazada', 0, importe)) AS T_vivas
        FROM solicitud GROUP BY pedido_id) t ON t.pedido_id = p.id
SET s.fecha_confirmacion = a.fecha
WHERE p.estado = 'pagado' AND s.estado = 'rechazada' AND s.fecha_confirmacion IS NULL
  AND a.importe = t.T_todas AND t.T_todas <> t.T_vivas;

SELECT p.id, a.pago, t.T_todas, t.T_vivas, COALESCE(a.aceptados, 0) AS aceptados
FROM pedido p
LEFT JOIN (SELECT pedido_id, SUM(importe) AS pago, COUNT(*) AS aceptados, MAX(fecha) AS fecha
             FROM pago WHERE estado = 'aceptado' GROUP BY pedido_id) a ON a.pedido_id = p.id
JOIN (SELECT pedido_id, SUM(importe) AS T_todas, SUM(IF(estado = 'rechazada', 0, importe)) AS T_vivas
        FROM solicitud GROUP BY pedido_id) t ON t.pedido_id = p.id
WHERE p.estado = 'pagado' AND EXISTS (SELECT 1 FROM solicitud s WHERE s.pedido_id = p.id
  AND s.estado = 'rechazada' AND s.fecha_confirmacion IS NULL)
  AND (a.aceptados IS NULL OR a.aceptados <> 1 OR a.pago NOT IN (t.T_todas, t.T_vivas)
       OR (a.pago <> t.T_vivas AND a.fecha IS NULL));

-- M15. Un solo documento de cada tipo por pedido y por solicitud, aunque haya varios procesos.
-- Si alguna de estas dos consultas devuelve filas, hay documentos repetidos: la última orden falla con
-- ERROR 1062 Duplicate entry '...' y no crea las claves ni borra nada. Revisa los repetidos antes de seguir.
SELECT tipo, pedido_id, COUNT(*) AS n FROM documento WHERE pedido_id IS NOT NULL GROUP BY tipo, pedido_id HAVING n > 1;
SELECT tipo, solicitud_id, COUNT(*) AS n FROM documento WHERE solicitud_id IS NOT NULL GROUP BY tipo, solicitud_id HAVING n > 1;
ALTER TABLE documento
  ADD UNIQUE KEY IF NOT EXISTS uq_documento_pedido (tipo, pedido_id),
  ADD UNIQUE KEY IF NOT EXISTS uq_documento_solicitud (tipo, solicitud_id);
