-- MONFERGRA · Equipo 10 · Estructura de la base de datos para un HOSTING (probada en MariaDB 10.4).
-- ARCHIVO GENERADO con `npm run sql-hosting` (en controlador/) a partir de modelo/monfergra.sql y modelo/sesiones.sql.
-- No lo edites a mano: cambia los originales y vuelve a generarlo (las pruebas avisan si dejan de coincidir).
--
-- A diferencia de monfergra.sql, no crea ni elige ninguna base: se importa DENTRO de la que da el panel del hosting.
-- En phpMyAdmin: elegir esa base en la columna de la izquierda, pestaña «Importar» y este archivo. En consola:
--   mysql -u USUARIO -p NOMBRE_DE_LA_BASE < monfergra_hosting.sql
-- Crea las tablas del modelo y la de sesiones del servidor (21 en total). No incluye datos: faltan
-- los servicios (controlador/bd/servicios_produccion.sql) y el administrador (npm run crear-admin).
-- No borra nada: si las tablas ya existen, la importación se detiene con un error.

-- Cuentas del panel y último acceso.
CREATE TABLE `administrador` (
  `id` int NOT NULL AUTO_INCREMENT,
  `usuario` varchar(50) NOT NULL,
  `correo` varchar(150) DEFAULT NULL,
  `contrasena_hash` varchar(255) NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_alta` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ultimo_acceso` DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_administrador_usuario (usuario),
  UNIQUE KEY uq_administrador_correo (correo),
  CONSTRAINT ck_administrador_activo CHECK (activo IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cuentas de clientes, perfil y aceptación de privacidad.
CREATE TABLE `cliente` (
  `id` int NOT NULL AUTO_INCREMENT,
  `correo` varchar(150) NOT NULL,
  `contrasena_hash` varchar(255) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `persona_contacto` varchar(100) DEFAULT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `fecha_alta` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  `nif` varchar(15) DEFAULT NULL,
  `direccion` varchar(255) DEFAULT NULL,
  `ultimo_acceso` DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cliente_correo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo y precio de cada reserva.
CREATE TABLE `servicio` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `tipo_solicitud` enum('presupuesto','socorrismo') NOT NULL,
  `importe_fijo` decimal(8,2) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_servicio_nombre (nombre),
  CONSTRAINT ck_servicio_importe CHECK (importe_fijo > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Descuentos por servicio y periodo de vigencia.
CREATE TABLE `oferta` (
  `id` int NOT NULL AUTO_INCREMENT,
  `servicio_id` int NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `tipo_descuento` enum('porcentaje','importe') NOT NULL DEFAULT 'porcentaje',
  `valor` decimal(8,2) NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_fin` date NOT NULL,
  `activa` tinyint(1) NOT NULL DEFAULT 1,
  `orden` smallint DEFAULT 1,
  `creada_por` int NOT NULL,
  `fecha_creacion` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_oferta_vigente (activa, fecha_inicio, fecha_fin),
  KEY idx_oferta_servicio_id (servicio_id),
  KEY idx_oferta_creada_por (creada_por),
  CONSTRAINT ck_oferta_valor CHECK (valor > 0),
  CONSTRAINT ck_oferta_porcentaje CHECK (tipo_descuento <> 'porcentaje' OR valor < 100),
  CONSTRAINT ck_oferta_fechas CHECK (fecha_fin >= fecha_inicio),
  CONSTRAINT ck_oferta_orden CHECK (orden BETWEEN 1 AND 99),
  CONSTRAINT ck_oferta_activa CHECK (activa IN (0,1)),
  CONSTRAINT fk_oferta_servicio_id FOREIGN KEY (servicio_id) REFERENCES servicio (id) ON DELETE RESTRICT,
  CONSTRAINT fk_oferta_creada_por FOREIGN KEY (creada_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Facturación del pedido y fechas de pago o cancelación, con o sin cuenta.
CREATE TABLE `pedido` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('pendiente_pago','pagado','cancelado') NOT NULL DEFAULT 'pendiente_pago',
  `factura_nombre` varchar(100) NOT NULL,
  `factura_correo` varchar(150) NOT NULL,
  `factura_nif` varchar(15) DEFAULT NULL,
  `factura_direccion` varchar(255) NOT NULL,
  `fecha_acepta_condiciones` datetime DEFAULT NULL,
  `cliente_id` int DEFAULT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `fecha_pago` DATETIME DEFAULT NULL,
  `fecha_cancelacion` DATETIME DEFAULT NULL,
  `motivo_cancelacion` enum('sin_pagar') DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_pedido_estado (estado, fecha),
  KEY idx_pedido_cliente (cliente_id),
  CONSTRAINT ck_pedido_fecha_pago CHECK (fecha_pago IS NULL OR estado = 'pagado'),
  CONSTRAINT ck_pedido_fecha_cancelacion CHECK (fecha_cancelacion IS NULL OR estado = 'cancelado'),
  CONSTRAINT ck_pedido_motivo_cancelacion CHECK (motivo_cancelacion IS NULL OR estado = 'cancelado'),
  CONSTRAINT fk_pedido_cliente_id FOREIGN KEY (cliente_id) REFERENCES cliente (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Línea de pedido con contacto, desglose, cobro e historial de estados.
CREATE TABLE `solicitud` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pedido_id` int NOT NULL,
  `servicio_id` int NOT NULL,
  `oferta_id` int DEFAULT NULL,
  `importe` decimal(8,2) NOT NULL,
  `estado` enum('pendiente','confirmada','rechazada','completada') NOT NULL DEFAULT 'pendiente',
  `fecha_solicitud` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_confirmacion` DATETIME DEFAULT NULL,
  `confirmada_por` int DEFAULT NULL,
  `contacto_nombre` varchar(100) NOT NULL,
  `contacto_correo` varchar(150) NOT NULL,
  `contacto_telefono` varchar(20) NOT NULL,
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  `importe_base` decimal(8,2) NOT NULL,
  `descuento` decimal(8,2) NOT NULL DEFAULT 0,
  `oferta_titulo` varchar(150) DEFAULT NULL,
  `fecha_rechazo` DATETIME DEFAULT NULL,
  `rechazada_por` int DEFAULT NULL,
  `fecha_completada` DATETIME DEFAULT NULL,
  `completada_por` int DEFAULT NULL,
  `cobrada` tinyint(1) NOT NULL DEFAULT 0,
  `devuelta_en` DATETIME DEFAULT NULL,
  `devuelta_por` int DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_solicitud_estado (estado, fecha_solicitud),
  KEY idx_solicitud_pedido (pedido_id),
  KEY idx_solicitud_servicio_id (servicio_id),
  KEY idx_solicitud_oferta_id (oferta_id),
  KEY idx_solicitud_confirmada_por (confirmada_por),
  KEY idx_solicitud_rechazada_por (rechazada_por),
  KEY idx_solicitud_completada_por (completada_por),
  KEY idx_solicitud_devuelta_por (devuelta_por),
  CONSTRAINT ck_solicitud_base CHECK (importe_base > 0),
  CONSTRAINT ck_solicitud_descuento CHECK (descuento >= 0),
  CONSTRAINT ck_solicitud_importe CHECK (importe >= 0),
  CONSTRAINT ck_solicitud_desglose CHECK (importe = importe_base - descuento),
  CONSTRAINT ck_solicitud_confirmacion CHECK (fecha_confirmacion IS NULL OR estado IN ('confirmada','completada')),
  CONSTRAINT ck_solicitud_rechazo CHECK (fecha_rechazo IS NULL OR estado = 'rechazada'),
  CONSTRAINT ck_solicitud_completada CHECK (fecha_completada IS NULL OR estado = 'completada'),
  CONSTRAINT ck_solicitud_cobrada CHECK (cobrada IN (0,1)),
  CONSTRAINT ck_solicitud_devolucion CHECK (
    (devuelta_en IS NULL AND devuelta_por IS NULL)
    OR (devuelta_en IS NOT NULL AND estado = 'rechazada' AND cobrada = 1)),
  CONSTRAINT fk_solicitud_pedido_id FOREIGN KEY (pedido_id) REFERENCES pedido (id) ON DELETE CASCADE,
  CONSTRAINT fk_solicitud_servicio_id FOREIGN KEY (servicio_id) REFERENCES servicio (id) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_oferta_id FOREIGN KEY (oferta_id) REFERENCES oferta (id) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_confirmada_por FOREIGN KEY (confirmada_por) REFERENCES administrador (id) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_rechazada_por FOREIGN KEY (rechazada_por) REFERENCES administrador (id) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_devuelta_por FOREIGN KEY (devuelta_por) REFERENCES administrador (id) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitud_completada_por FOREIGN KEY (completada_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Detalles de la visita de presupuesto.
CREATE TABLE `solicitud_presupuesto` (
  `solicitud_id` int NOT NULL,
  `localidad` varchar(100) NOT NULL,
  `descripcion` text NOT NULL,
  `fecha_hora_visita` datetime DEFAULT NULL,
  PRIMARY KEY (solicitud_id),
  CONSTRAINT fk_solicitud_presupuesto_solicitud_id FOREIGN KEY (solicitud_id) REFERENCES solicitud (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Fechas, piscina y horario de la reserva.
CREATE TABLE `solicitud_socorrismo` (
  `solicitud_id` int NOT NULL,
  `direccion_piscina` varchar(255) NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_fin` date NOT NULL,
  `horario` varchar(100) NOT NULL,
  `observaciones` text NULL,
  PRIMARY KEY (solicitud_id),
  CONSTRAINT ck_socorrismo_fechas CHECK (fecha_fin >= fecha_inicio),
  CONSTRAINT fk_solicitud_socorrismo_solicitud_id FOREIGN KEY (solicitud_id) REFERENCES solicitud (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Obras publicadas y responsables de su alta y última edición.
CREATE TABLE `obra_realizada` (
  `id` int NOT NULL AUTO_INCREMENT,
  `servicio_id` int NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `anio` smallint DEFAULT NULL,
  `fecha_publicacion` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `creada_por` int NOT NULL,
  `destacada` tinyint(1) NOT NULL DEFAULT 0,
  `actualizada_por` int DEFAULT NULL,
  `fecha_actualizacion` DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_obra_realizada_servicio_id (servicio_id),
  KEY idx_obra_realizada_creada_por (creada_por),
  KEY idx_obra_realizada_actualizada_por (actualizada_por),
  CONSTRAINT ck_obra_anio CHECK (anio IS NULL OR anio BETWEEN 1950 AND 2100),
  CONSTRAINT ck_obra_realizada_destacada CHECK (destacada IN (0,1)),
  CONSTRAINT fk_obra_realizada_servicio_id FOREIGN KEY (servicio_id) REFERENCES servicio (id) ON DELETE RESTRICT,
  CONSTRAINT fk_obra_realizada_creada_por FOREIGN KEY (creada_por) REFERENCES administrador (id) ON DELETE RESTRICT,
  CONSTRAINT fk_obra_realizada_actualizada_por FOREIGN KEY (actualizada_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ruta y posición de cada foto de la obra.
CREATE TABLE `foto_obra` (
  `id` int NOT NULL AUTO_INCREMENT,
  `obra_id` int NOT NULL,
  `ruta` varchar(255) NOT NULL,
  `orden` smallint NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_foto_obra_orden (obra_id, orden),
  UNIQUE KEY uq_foto_obra_ruta (ruta),
  CONSTRAINT ck_foto_obra_orden CHECK (orden BETWEEN 1 AND 20),
  CONSTRAINT fk_foto_obra_obra_id FOREIGN KEY (obra_id) REFERENCES obra_realizada (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ruta y posición de cada foto de la solicitud.
CREATE TABLE `foto_solicitud` (
  `id` int NOT NULL AUTO_INCREMENT,
  `solicitud_id` int NOT NULL,
  `ruta` varchar(255) NOT NULL,
  `orden` smallint NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_foto_solicitud_orden (solicitud_id, orden),
  UNIQUE KEY uq_foto_solicitud_ruta (ruta),
  CONSTRAINT ck_foto_solicitud_orden CHECK (orden BETWEEN 1 AND 20),
  CONSTRAINT fk_foto_solicitud_solicitud_id FOREIGN KEY (solicitud_id) REFERENCES solicitud_presupuesto (solicitud_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Valoración de un servicio y última revisión.
CREATE TABLE `encuesta` (
  `id` int NOT NULL AUTO_INCREMENT,
  `servicio_id` int NOT NULL,
  `puntuacion` smallint NOT NULL,
  `comentario` text NULL,
  `nombre_mostrado` varchar(100) DEFAULT NULL,
  `publicada` tinyint(1) NOT NULL DEFAULT 0,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `cliente_id` int DEFAULT NULL,
  `fecha_revision` DATETIME DEFAULT NULL,
  `revisada_por` int DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_encuesta_publicada (publicada, fecha),
  KEY idx_encuesta_servicio_id (servicio_id),
  KEY idx_encuesta_cliente_id (cliente_id),
  KEY idx_encuesta_revisada_por (revisada_por),
  CONSTRAINT ck_encuesta_puntuacion CHECK (puntuacion BETWEEN 1 AND 5),
  CONSTRAINT ck_encuesta_publicada CHECK (publicada IN (0,1)),
  CONSTRAINT fk_encuesta_servicio_id FOREIGN KEY (servicio_id) REFERENCES servicio (id) ON DELETE RESTRICT,
  CONSTRAINT fk_encuesta_cliente_id FOREIGN KEY (cliente_id) REFERENCES cliente (id) ON DELETE SET NULL,
  CONSTRAINT fk_encuesta_revisada_por FOREIGN KEY (revisada_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Consultas, consentimiento y atención del contacto.
CREATE TABLE `mensaje_contacto` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cliente_id` int DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  `contacto` varchar(150) NOT NULL,
  `mensaje` text NOT NULL,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('pendiente','respondido') NOT NULL DEFAULT 'pendiente',
  `atendido_por` int DEFAULT NULL,
  `fecha_respuesta` DATETIME DEFAULT NULL,
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_contacto_estado (estado, fecha),
  KEY idx_mensaje_contacto_cliente_id (cliente_id),
  KEY idx_mensaje_contacto_atendido_por (atendido_por),
  CONSTRAINT ck_contacto_respuesta CHECK ((estado = 'respondido') = (fecha_respuesta IS NOT NULL)),
  CONSTRAINT fk_mensaje_contacto_cliente_id FOREIGN KEY (cliente_id) REFERENCES cliente (id) ON DELETE SET NULL,
  CONSTRAINT fk_mensaje_contacto_atendido_por FOREIGN KEY (atendido_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Conversaciones de clientes y visitantes.
CREATE TABLE `conversacion` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cliente_id` int DEFAULT NULL,
  `token_visitante` varchar(64) DEFAULT NULL,
  `nombre_visitante` varchar(100) DEFAULT NULL,
  `fecha_inicio` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_conversacion_token (token_visitante),
  KEY idx_conversacion_cliente_id (cliente_id),
  CONSTRAINT fk_conversacion_cliente_id FOREIGN KEY (cliente_id) REFERENCES cliente (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mensajes, emisor y estado de lectura.
CREATE TABLE `mensaje_chat` (
  `id` int NOT NULL AUTO_INCREMENT,
  `conversacion_id` int NOT NULL,
  `emisor` enum('visitante','administrador') NOT NULL,
  `administrador_id` int DEFAULT NULL,
  `contenido` text NOT NULL,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `leido` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_chat_sin_leer (conversacion_id, emisor, leido),
  KEY idx_mensaje_chat_administrador_id (administrador_id),
  CONSTRAINT ck_chat_emisor CHECK ((emisor = 'administrador') = (administrador_id IS NOT NULL)),
  CONSTRAINT ck_mensaje_chat_leido CHECK (leido IN (0,1)),
  CONSTRAINT fk_mensaje_chat_conversacion_id FOREIGN KEY (conversacion_id) REFERENCES conversacion (id) ON DELETE CASCADE,
  CONSTRAINT fk_mensaje_chat_administrador_id FOREIGN KEY (administrador_id) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Intentos de pago aceptados o rechazados.
CREATE TABLE `pago` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pedido_id` int NOT NULL,
  `numero_operacion` varchar(50) DEFAULT NULL,
  `importe` decimal(8,2) NOT NULL,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('aceptado','rechazado') NOT NULL,
  `simulado` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pago_operacion (numero_operacion),
  KEY idx_pago_fecha (fecha),
  KEY idx_pago_pedido_id (pedido_id),
  CONSTRAINT ck_pago_importe CHECK (importe > 0),
  CONSTRAINT ck_pago_simulado CHECK (simulado IN (0,1)),
  CONSTRAINT fk_pago_pedido_id FOREIGN KEY (pedido_id) REFERENCES pedido (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Justificantes y presupuestos numerados por tipo y año.
CREATE TABLE `documento` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tipo` enum('presupuesto','factura') NOT NULL,
  `numero` varchar(30) NOT NULL,
  `solicitud_id` int DEFAULT NULL,
  `pedido_id` int DEFAULT NULL,
  `ruta_pdf` varchar(255) NOT NULL,
  `fecha_emision` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `emitido_por` int DEFAULT NULL,
  `anio` smallint NOT NULL,
  `secuencia` int NOT NULL,
  `importe` decimal(8,2) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_documento_numero (numero),
  UNIQUE KEY uq_documento_serie (tipo, anio, secuencia),
  UNIQUE KEY uq_documento_pedido (tipo, pedido_id),
  UNIQUE KEY uq_documento_solicitud (tipo, solicitud_id),
  KEY idx_documento_solicitud_id (solicitud_id),
  KEY idx_documento_pedido_id (pedido_id),
  KEY idx_documento_emitido_por (emitido_por),
  CONSTRAINT ck_documento_origen CHECK ((tipo = 'factura' AND pedido_id IS NOT NULL AND solicitud_id IS NULL)
    OR (tipo = 'presupuesto' AND solicitud_id IS NOT NULL AND pedido_id IS NULL)),
  CONSTRAINT fk_documento_solicitud_id FOREIGN KEY (solicitud_id) REFERENCES solicitud (id) ON DELETE RESTRICT,
  CONSTRAINT fk_documento_pedido_id FOREIGN KEY (pedido_id) REFERENCES pedido (id) ON DELETE RESTRICT,
  CONSTRAINT fk_documento_emitido_por FOREIGN KEY (emitido_por) REFERENCES administrador (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Último número reservado en cada serie anual.
CREATE TABLE `contador_documento` (
  `tipo` enum('presupuesto','factura') NOT NULL,
  `anio` smallint NOT NULL,
  `ultimo` int NOT NULL,
  PRIMARY KEY (tipo, anio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historial de acciones. El detalle se limita a identificadores, estados e importes.
CREATE TABLE `actividad` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `administrador_id` int DEFAULT NULL,
  `cliente_id` int DEFAULT NULL,
  `accion` varchar(40) NOT NULL,
  `entidad` varchar(30) NOT NULL,
  `entidad_id` int DEFAULT NULL,
  `detalle` varchar(255) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_actividad_entidad (entidad, entidad_id),
  KEY idx_actividad_fecha (fecha),
  KEY idx_actividad_administrador_id (administrador_id),
  KEY idx_actividad_cliente_id (cliente_id),
  CONSTRAINT fk_actividad_administrador_id FOREIGN KEY (administrador_id) REFERENCES administrador (id) ON DELETE SET NULL,
  CONSTRAINT fk_actividad_cliente_id FOREIGN KEY (cliente_id) REFERENCES cliente (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Resultado de cada envío sin guardar el cuerpo ni los adjuntos.
CREATE TABLE `correo_enviado` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `tipo` varchar(30) NOT NULL,
  `destinatario` varchar(150) NOT NULL,
  `asunto` varchar(200) NOT NULL,
  `modo` varchar(15) NOT NULL,
  `enviado` tinyint(1) NOT NULL,
  `motivo` varchar(255) DEFAULT NULL,
  `pedido_id` int DEFAULT NULL,
  `solicitud_id` int DEFAULT NULL,
  `documento_id` int DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_correo_enviado_pedido_id (pedido_id),
  KEY idx_correo_enviado_solicitud_id (solicitud_id),
  KEY idx_correo_enviado_documento_id (documento_id),
  CONSTRAINT ck_correo_enviado_enviado CHECK (enviado IN (0,1)),
  CONSTRAINT fk_correo_enviado_pedido_id FOREIGN KEY (pedido_id) REFERENCES pedido (id) ON DELETE SET NULL,
  CONSTRAINT fk_correo_enviado_solicitud_id FOREIGN KEY (solicitud_id) REFERENCES solicitud (id) ON DELETE SET NULL,
  CONSTRAINT fk_correo_enviado_documento_id FOREIGN KEY (documento_id) REFERENCES documento (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sesion (
  id     varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  datos  mediumtext NOT NULL,
  caduca datetime NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sesion_caduca (caduca)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
