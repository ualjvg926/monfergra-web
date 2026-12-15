-- La copia de filas y el cierre de sesiones forman una transacción. El DDL anterior no se deshace.
-- La v1 no registraba el alta del administrador ni la creación de la oferta: en esas columnas
-- nuevas queda la fecha de incorporación a la v2. Los accesos y revisiones desconocidos quedan a NULL.
START TRANSACTION;

INSERT INTO administrador (id, usuario, correo, contrasena_hash)
SELECT id, usuario, correo, contrasena_hash FROM v1_administrador;

INSERT INTO cliente (id, correo, contrasena_hash, nombre, telefono, nif, direccion, fecha_alta, fecha_acepta_privacidad)
SELECT c.id, c.correo, c.contrasena_hash, c.nombre, c.telefono, v.nif, v.direccion, c.fecha_alta, c.fecha_acepta_privacidad
FROM v1_cliente c JOIN v1_visitante v ON v.id = c.visitante_id;

INSERT INTO servicio (id, nombre, tipo_solicitud, importe_fijo)
SELECT id, nombre, tipo_solicitud, importe_fijo FROM v1_servicio;

INSERT INTO oferta (id, servicio_id, titulo, descripcion, tipo_descuento, valor, fecha_inicio, fecha_fin, activa, orden, creada_por)
SELECT id, servicio_id, titulo, descripcion, tipo_descuento, valor, fecha_inicio, fecha_fin, activa, orden, creada_por
FROM v1_oferta;

-- Se conserva el NIF vacío de una factura propia. Una cadena vacía indica que faltaba la dirección.
INSERT INTO pedido (id, cliente_id, fecha, estado, factura_nombre, factura_correo, factura_nif,
                    factura_direccion, telefono, fecha_acepta_condiciones, fecha_pago)
SELECT p.id, c.id, p.fecha, IF(p.estado = 'carrito', 'cancelado', p.estado),
       COALESCE(p.factura_nombre, v.nombre), COALESCE(p.factura_correo, v.correo),
       IF(p.factura_nombre IS NULL, v.nif, p.factura_nif),
       COALESCE(p.factura_direccion, v.direccion, ''), COALESCE(v.telefono, ''), p.fecha_acepta_condiciones,
       (SELECT MIN(a.fecha) FROM v1_pago a WHERE a.pedido_id = p.id AND a.estado = 'aceptado')
FROM v1_pedido p JOIN v1_visitante v ON v.id = p.visitante_id
LEFT JOIN v1_cliente c ON c.visitante_id = p.visitante_id;

-- Desglose aproximado: la v1 solo conservaba el importe final y la referencia a la oferta.
-- C1-b: en una rechazada la fecha de confirmación antigua señalaba que se había cobrado.
INSERT INTO solicitud (id, pedido_id, servicio_id, oferta_id, importe_base, descuento, importe, oferta_titulo,
                       estado, fecha_solicitud, fecha_confirmacion, confirmada_por, fecha_rechazo, rechazada_por,
                       cobrada, contacto_nombre, contacto_correo, contacto_telefono, fecha_acepta_privacidad)
SELECT s.id, s.pedido_id, s.servicio_id, s.oferta_id,
       IF(s.oferta_id IS NOT NULL AND s.importe < sv.importe_fijo, sv.importe_fijo, s.importe),
       IF(s.oferta_id IS NOT NULL AND s.importe < sv.importe_fijo, sv.importe_fijo - s.importe, 0),
       s.importe, o.titulo, s.estado, s.fecha_solicitud,
       IF(s.estado = 'rechazada', NULL, s.fecha_confirmacion),
       IF(s.estado = 'rechazada', NULL, s.confirmada_por),
       IF(s.estado = 'rechazada', s.fecha_confirmacion, NULL),
       IF(s.estado = 'rechazada' AND s.fecha_confirmacion IS NOT NULL, s.confirmada_por, NULL),
       p.estado = 'pagado' AND (s.estado <> 'rechazada' OR s.fecha_confirmacion IS NOT NULL),
       COALESCE(s.contacto_nombre, p.factura_nombre), COALESCE(s.contacto_correo, p.factura_correo),
       COALESCE(s.contacto_telefono, p.telefono, ''), s.fecha_acepta_privacidad
FROM v1_solicitud s JOIN pedido p ON p.id = s.pedido_id
JOIN servicio sv ON sv.id = s.servicio_id LEFT JOIN oferta o ON o.id = s.oferta_id;

INSERT INTO solicitud_presupuesto (solicitud_id, localidad, descripcion, fecha_hora_visita)
SELECT solicitud_id, localidad, COALESCE(descripcion, ''), fecha_hora_visita FROM v1_solicitud_presupuesto;

INSERT INTO solicitud_socorrismo (solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, horario, observaciones)
SELECT solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, COALESCE(horario, ''), observaciones
FROM v1_solicitud_socorrismo;

INSERT INTO obra_realizada (id, servicio_id, titulo, anio, fecha_publicacion, creada_por, destacada)
SELECT id, servicio_id, titulo, anio, fecha_publicacion, creada_por, destacada FROM v1_obra_realizada;

INSERT INTO foto_obra (id, obra_id, ruta, orden)
SELECT id, obra_id, ruta, orden FROM v1_foto_obra;

INSERT INTO foto_solicitud (id, solicitud_id, ruta, orden)
SELECT id, solicitud_id, ruta, orden FROM v1_foto_solicitud;

INSERT INTO encuesta (id, servicio_id, puntuacion, comentario, nombre_mostrado, publicada, fecha)
SELECT id, servicio_id, puntuacion, comentario, nombre_mostrado, publicada, fecha FROM v1_encuesta;

INSERT INTO mensaje_contacto (id, cliente_id, nombre, contacto, mensaje, fecha, estado, atendido_por, fecha_respuesta, fecha_acepta_privacidad)
SELECT id, cliente_id, nombre, contacto, mensaje, fecha, estado, atendido_por, fecha_respuesta, fecha_acepta_privacidad FROM v1_mensaje_contacto;

INSERT INTO conversacion (id, cliente_id, token_visitante, nombre_visitante, fecha_inicio)
SELECT id, cliente_id, token_visitante, nombre_visitante, fecha_inicio FROM v1_conversacion;

INSERT INTO mensaje_chat (id, conversacion_id, emisor, administrador_id, contenido, fecha, leido)
SELECT id, conversacion_id, emisor, administrador_id, contenido, fecha, COALESCE(leido, 0) FROM v1_mensaje_chat;

INSERT INTO pago (id, pedido_id, numero_operacion, importe, fecha, estado, simulado)
SELECT id, pedido_id, numero_operacion, importe, fecha, estado, 0 FROM v1_pago;

-- Sin justificante de cobro conocido, el importe histórico queda a NULL.
INSERT INTO documento (id, tipo, numero, solicitud_id, pedido_id, ruta_pdf, fecha_emision, emitido_por, anio, secuencia, importe)
SELECT d.id, d.tipo, d.numero, d.solicitud_id, d.pedido_id, d.ruta_pdf, d.fecha_emision, d.emitido_por,
       CAST(SUBSTRING(d.numero, 5, 4) AS UNSIGNED), CAST(RIGHT(d.numero, 6) AS UNSIGNED),
       (SELECT SUM(a.importe) FROM v1_pago a WHERE a.pedido_id = d.pedido_id AND a.estado = 'aceptado')
FROM v1_documento d;

INSERT INTO contador_documento (tipo, anio, ultimo)
SELECT tipo, anio, MAX(secuencia) FROM documento GROUP BY tipo, anio;

-- No se inventan actividades ni envíos. Todos vuelven a entrar y se pierden los carritos abiertos.
DELETE FROM sesion;
COMMIT;
