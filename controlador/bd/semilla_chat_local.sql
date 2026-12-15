-- CHATS FICTICIOS solo para probar el panel en local.
USE monfergra;
INSERT IGNORE INTO cliente (id, correo, contrasena_hash, nombre, telefono)
 VALUES (1, 'laspalmeras@ejemplo.es', 'sin_acceso', 'C. P. Las Palmeras', '600111222');
-- En la v1 los pedidos de Las Palmeras y su cuenta compartían visitante.
UPDATE pedido SET cliente_id = 1 WHERE id IN (1,3) AND factura_correo = 'laspalmeras@ejemplo.es';
REPLACE INTO conversacion (id, cliente_id, token_visitante, nombre_visitante) VALUES
 (1, 1, NULL, NULL),
 (2, NULL, 'semilla_chat_fincas_sol_0000000000000000000000', 'Admin. Fincas Sol');
REPLACE INTO mensaje_chat (id, conversacion_id, emisor, administrador_id, contenido, leido) VALUES
 (1, 1, 'visitante', NULL, 'Buenos días, ¿cuándo pasáis a revisar el cloro de la piscina?', 1),
 (2, 1, 'administrador', 1, 'Hola, mañana a las 9:00 pasa el técnico.', 1),
 (3, 1, 'visitante', NULL, 'Perfecto, ¿podéis mandarnos también el certificado del agua?', 0),
 (4, 2, 'visitante', NULL, 'Recibido el presupuesto, gracias.', 0);
UPDATE mensaje_chat SET leido = 0 WHERE id IN (3, 4);
