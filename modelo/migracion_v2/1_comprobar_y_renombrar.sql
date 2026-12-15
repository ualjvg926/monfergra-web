-- Importa en una sesión nueva, con la base seleccionada y detención al primer error (sin --force).
-- Las comprobaciones solo escriben en una tabla temporal. Un 0 viola el CHECK cuyo nombre
-- explica qué corregir. No se renombra nada hasta que todas pasan. Se necesita permiso
-- para crear tablas temporales y modificar la estructura, solo durante la migración.
-- Detén la web y haz una copia externa antes de empezar. Usa la zona horaria de la web.
DROP TEMPORARY TABLE IF EXISTS _comprobacion_v2;
CREATE TEMPORARY TABLE _comprobacion_v2 (
  sin_copia TINYINT DEFAULT 1,
  sin_contador TINYINT DEFAULT 1,
  sin_tablas_nuevas TINYINT DEFAULT 1,
  completa TINYINT DEFAULT 1,
  numeros TINYINT DEFAULT 1,
  correos TINYINT DEFAULT 1,
  pagos TINYINT DEFAULT 1,
  CONSTRAINT ck_ya_existe_copia_v1 CHECK (sin_copia = 1),
  CONSTRAINT ck_ya_existe_contador_documento CHECK (sin_contador = 1),
  CONSTRAINT ck_ya_existen_tablas_v2 CHECK (sin_tablas_nuevas = 1),
  CONSTRAINT ck_falta_actualizar_14_12 CHECK (completa = 1),
  CONSTRAINT ck_numero_documento_invalido CHECK (numeros = 1),
  CONSTRAINT ck_correo_administrador_repetido CHECK (correos = 1),
  CONSTRAINT ck_pago_pendiente_sin_equivalencia CHECK (pagos = 1)
) ENGINE=InnoDB;

INSERT INTO _comprobacion_v2 (sin_copia)
SELECT COUNT(*) = 0 FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND LEFT(TABLE_NAME, 3) = 'v1_';
INSERT INTO _comprobacion_v2 (sin_contador)
SELECT COUNT(*) = 0 FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contador_documento';
INSERT INTO _comprobacion_v2 (sin_tablas_nuevas)
SELECT COUNT(*) = 0 FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('actividad', 'correo_enviado');

-- Columnas de la v1 con las dos actualizaciones, sesiones, hora local y claves de documento.
INSERT INTO _comprobacion_v2 (completa)
SELECT COUNT(*) = 127
FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND (
  (TABLE_NAME = 'administrador' AND COLUMN_NAME IN ('id', 'usuario', 'correo', 'contrasena_hash')) OR
  (TABLE_NAME = 'visitante' AND COLUMN_NAME IN ('id', 'nombre', 'correo', 'telefono', 'nif', 'direccion', 'fecha_primer_pedido')) OR
  (TABLE_NAME = 'cliente' AND COLUMN_NAME IN ('id', 'visitante_id', 'correo', 'contrasena_hash', 'nombre', 'telefono', 'fecha_alta', 'fecha_acepta_privacidad')) OR
  (TABLE_NAME = 'servicio' AND COLUMN_NAME IN ('id', 'nombre', 'tipo_solicitud', 'importe_fijo')) OR
  (TABLE_NAME = 'oferta' AND COLUMN_NAME IN ('id', 'servicio_id', 'titulo', 'descripcion', 'tipo_descuento', 'valor', 'fecha_inicio', 'fecha_fin', 'activa', 'orden', 'creada_por')) OR
  (TABLE_NAME = 'pedido' AND COLUMN_NAME IN ('id', 'visitante_id', 'fecha', 'estado', 'factura_nombre', 'factura_correo', 'factura_nif', 'factura_direccion', 'fecha_acepta_condiciones')) OR
  (TABLE_NAME = 'solicitud' AND COLUMN_NAME IN ('id', 'pedido_id', 'servicio_id', 'oferta_id', 'importe', 'estado', 'fecha_solicitud', 'fecha_confirmacion', 'confirmada_por', 'contacto_nombre', 'contacto_correo', 'contacto_telefono', 'fecha_acepta_privacidad')) OR
  (TABLE_NAME = 'solicitud_presupuesto' AND COLUMN_NAME IN ('solicitud_id', 'localidad', 'descripcion', 'fecha_hora_visita')) OR
  (TABLE_NAME = 'solicitud_socorrismo' AND COLUMN_NAME IN ('solicitud_id', 'direccion_piscina', 'fecha_inicio', 'fecha_fin', 'horario', 'observaciones')) OR
  (TABLE_NAME = 'obra_realizada' AND COLUMN_NAME IN ('id', 'servicio_id', 'titulo', 'anio', 'fecha_publicacion', 'creada_por', 'destacada')) OR
  (TABLE_NAME = 'foto_obra' AND COLUMN_NAME IN ('id', 'obra_id', 'ruta', 'orden')) OR
  (TABLE_NAME = 'foto_solicitud' AND COLUMN_NAME IN ('id', 'solicitud_id', 'ruta', 'orden')) OR
  (TABLE_NAME = 'encuesta' AND COLUMN_NAME IN ('id', 'servicio_id', 'puntuacion', 'comentario', 'nombre_mostrado', 'publicada', 'fecha')) OR
  (TABLE_NAME = 'mensaje_contacto' AND COLUMN_NAME IN ('id', 'cliente_id', 'nombre', 'contacto', 'mensaje', 'fecha', 'estado', 'atendido_por', 'fecha_respuesta', 'fecha_acepta_privacidad')) OR
  (TABLE_NAME = 'conversacion' AND COLUMN_NAME IN ('id', 'cliente_id', 'token_visitante', 'nombre_visitante', 'fecha_inicio')) OR
  (TABLE_NAME = 'mensaje_chat' AND COLUMN_NAME IN ('id', 'conversacion_id', 'emisor', 'administrador_id', 'contenido', 'fecha', 'leido')) OR
  (TABLE_NAME = 'pago' AND COLUMN_NAME IN ('id', 'pedido_id', 'numero_operacion', 'importe', 'fecha', 'estado')) OR
  (TABLE_NAME = 'documento' AND COLUMN_NAME IN ('id', 'tipo', 'numero', 'solicitud_id', 'pedido_id', 'ruta_pdf', 'fecha_emision', 'emitido_por')) OR
  (TABLE_NAME = 'sesion' AND COLUMN_NAME IN ('id', 'datos', 'caduca'))
);
INSERT INTO _comprobacion_v2 (completa)
SELECT COUNT(*) = 1 FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitud_presupuesto'
  AND COLUMN_NAME = 'fecha_hora_visita' AND DATA_TYPE = 'datetime';
INSERT INTO _comprobacion_v2 (completa)
SELECT COUNT(*) = 2 FROM (
  SELECT INDEX_NAME FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'documento' AND NON_UNIQUE = 0
    AND INDEX_NAME IN ('uq_documento_pedido', 'uq_documento_solicitud')
  GROUP BY INDEX_NAME
  HAVING COUNT(*) = 2 AND SUM(COLUMN_NAME = 'tipo') = 1
     AND SUM(COLUMN_NAME = IF(INDEX_NAME = 'uq_documento_pedido', 'pedido_id', 'solicitud_id')) = 1
) claves;

INSERT INTO _comprobacion_v2 (numeros)
SELECT COUNT(*) = 0 FROM documento
WHERE CHAR_LENGTH(numero) <> 15 OR numero NOT REGEXP '^(FAC|PRE)-[0-9]{4}-[0-9]{6}$'
   OR BINARY LEFT(numero, 3) <> IF(tipo = 'factura', 'FAC', 'PRE');
INSERT INTO _comprobacion_v2 (correos)
SELECT COUNT(correo) = COUNT(DISTINCT correo) FROM administrador;
INSERT INTO _comprobacion_v2 (pagos)
SELECT COUNT(*) = 0 FROM pago WHERE estado = 'pendiente';
DROP TEMPORARY TABLE _comprobacion_v2;

RENAME TABLE
  administrador TO v1_administrador,
  visitante TO v1_visitante,
  cliente TO v1_cliente,
  servicio TO v1_servicio,
  oferta TO v1_oferta,
  pedido TO v1_pedido,
  solicitud TO v1_solicitud,
  solicitud_presupuesto TO v1_solicitud_presupuesto,
  solicitud_socorrismo TO v1_solicitud_socorrismo,
  obra_realizada TO v1_obra_realizada,
  foto_obra TO v1_foto_obra,
  foto_solicitud TO v1_foto_solicitud,
  encuesta TO v1_encuesta,
  mensaje_contacto TO v1_mensaje_contacto,
  conversacion TO v1_conversacion,
  mensaje_chat TO v1_mensaje_chat,
  pago TO v1_pago,
  documento TO v1_documento;
