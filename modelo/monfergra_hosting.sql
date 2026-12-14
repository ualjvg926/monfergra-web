-- MONFERGRA · Equipo 10 · Estructura de la base de datos para un HOSTING (probada en MariaDB 10.4).
-- ARCHIVO GENERADO con `npm run sql-hosting` (en controlador/) a partir de modelo/monfergra.sql y modelo/sesiones.sql.
-- No lo edites a mano: cambia los originales y vuelve a generarlo (las pruebas avisan si dejan de coincidir).
--
-- A diferencia de monfergra.sql, no crea ni elige ninguna base: se importa DENTRO de la que da el panel del hosting.
-- En phpMyAdmin: elegir esa base en la columna de la izquierda, pestaña «Importar» y este archivo. En consola:
--   mysql -u USUARIO -p NOMBRE_DE_LA_BASE < monfergra_hosting.sql
-- Crea las tablas del modelo y la de sesiones del servidor (19 en total). No incluye datos: faltan
-- los servicios (controlador/bd/servicios_produccion.sql) y el administrador (npm run crear-admin).
-- No borra nada: si las tablas ya existen, la importación se detiene con un error.

SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE `administrador` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario` varchar(50) NOT NULL,
  `correo` varchar(150) DEFAULT NULL,
  `contrasena_hash` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario` (`usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cliente` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `visitante_id` int(11) NOT NULL,
  `correo` varchar(150) NOT NULL,
  `contrasena_hash` varchar(255) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `fecha_alta` timestamp NULL DEFAULT current_timestamp(),
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `visitante_id` (`visitante_id`),
  UNIQUE KEY `correo` (`correo`),
  CONSTRAINT `fk_cliente_visitante` FOREIGN KEY (`visitante_id`) REFERENCES `visitante` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `conversacion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cliente_id` int(11) DEFAULT NULL,
  `token_visitante` varchar(64) DEFAULT NULL,
  `nombre_visitante` varchar(100) DEFAULT NULL,
  `fecha_inicio` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_visitante` (`token_visitante`),
  KEY `fk_conversacion_cliente` (`cliente_id`),
  CONSTRAINT `fk_conversacion_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `documento` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tipo` enum('presupuesto','factura') NOT NULL,
  `numero` varchar(30) NOT NULL,
  `solicitud_id` int(11) DEFAULT NULL,
  `pedido_id` int(11) DEFAULT NULL,
  `ruta_pdf` varchar(255) NOT NULL,
  `fecha_emision` timestamp NULL DEFAULT current_timestamp(),
  `emitido_por` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero` (`numero`),
  KEY `fk_documento_solicitud` (`solicitud_id`),
  KEY `fk_documento_pedido` (`pedido_id`),
  KEY `fk_documento_admin` (`emitido_por`),
  UNIQUE KEY `uq_documento_pedido` (`tipo`,`pedido_id`),
  UNIQUE KEY `uq_documento_solicitud` (`tipo`,`solicitud_id`),
  CONSTRAINT `fk_documento_admin` FOREIGN KEY (`emitido_por`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_documento_pedido` FOREIGN KEY (`pedido_id`) REFERENCES `pedido` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_documento_solicitud` FOREIGN KEY (`solicitud_id`) REFERENCES `solicitud` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `encuesta` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `servicio_id` int(11) NOT NULL,
  `puntuacion` smallint(6) NOT NULL,
  `comentario` text DEFAULT NULL,
  `nombre_mostrado` varchar(100) DEFAULT NULL,
  `publicada` tinyint(1) NOT NULL DEFAULT 0,
  `fecha` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_encuesta_servicio` (`servicio_id`),
  CONSTRAINT `fk_encuesta_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicio` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `foto_obra` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `obra_id` int(11) NOT NULL,
  `ruta` varchar(255) NOT NULL,
  `orden` smallint(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_foto_obra` (`obra_id`),
  CONSTRAINT `fk_foto_obra` FOREIGN KEY (`obra_id`) REFERENCES `obra_realizada` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `foto_solicitud` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `solicitud_id` int(11) NOT NULL,
  `ruta` varchar(255) NOT NULL,
  `orden` smallint(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_foto_solicitud` (`solicitud_id`),
  CONSTRAINT `fk_foto_solicitud` FOREIGN KEY (`solicitud_id`) REFERENCES `solicitud_presupuesto` (`solicitud_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `mensaje_chat` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `emisor` enum('visitante','administrador') NOT NULL,
  `administrador_id` int(11) DEFAULT NULL,
  `contenido` text NOT NULL,
  `fecha` timestamp NULL DEFAULT current_timestamp(),
  `leido` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_chat_conversacion` (`conversacion_id`),
  KEY `fk_chat_admin` (`administrador_id`),
  CONSTRAINT `fk_chat_admin` FOREIGN KEY (`administrador_id`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_chat_conversacion` FOREIGN KEY (`conversacion_id`) REFERENCES `conversacion` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `mensaje_contacto` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cliente_id` int(11) DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  `contacto` varchar(150) NOT NULL,
  `mensaje` text NOT NULL,
  `fecha` timestamp NULL DEFAULT current_timestamp(),
  `estado` enum('pendiente','respondido') NOT NULL DEFAULT 'pendiente',
  `atendido_por` int(11) DEFAULT NULL,
  `fecha_respuesta` timestamp NULL DEFAULT NULL,
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_mensaje_cliente` (`cliente_id`),
  KEY `fk_mensaje_admin` (`atendido_por`),
  CONSTRAINT `fk_mensaje_admin` FOREIGN KEY (`atendido_por`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_mensaje_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `obra_realizada` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `servicio_id` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `anio` smallint(6) DEFAULT NULL,
  `fecha_publicacion` timestamp NULL DEFAULT current_timestamp(),
  `creada_por` int(11) NOT NULL,
  `destacada` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_obra_servicio` (`servicio_id`),
  KEY `fk_obra_admin` (`creada_por`),
  CONSTRAINT `fk_obra_admin` FOREIGN KEY (`creada_por`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_obra_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicio` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `oferta` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `servicio_id` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `tipo_descuento` enum('porcentaje','importe') NOT NULL DEFAULT 'porcentaje',
  `valor` decimal(8,2) NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_fin` date NOT NULL,
  `activa` tinyint(1) NOT NULL DEFAULT 1,
  `orden` smallint(6) DEFAULT 1,
  `creada_por` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_oferta_servicio` (`servicio_id`),
  KEY `fk_oferta_admin` (`creada_por`),
  CONSTRAINT `fk_oferta_admin` FOREIGN KEY (`creada_por`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_oferta_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicio` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `pago` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `pedido_id` int(11) NOT NULL,
  `numero_operacion` varchar(50) DEFAULT NULL,
  `importe` decimal(8,2) NOT NULL,
  `fecha` timestamp NULL DEFAULT current_timestamp(),
  `estado` enum('pendiente','aceptado','rechazado') NOT NULL DEFAULT 'pendiente',
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero_operacion` (`numero_operacion`),
  KEY `fk_pago_pedido` (`pedido_id`),
  CONSTRAINT `fk_pago_pedido` FOREIGN KEY (`pedido_id`) REFERENCES `pedido` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `pedido` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `visitante_id` int(11) NOT NULL,
  `fecha` timestamp NULL DEFAULT current_timestamp(),
  `estado` enum('carrito','pendiente_pago','pagado','cancelado') NOT NULL DEFAULT 'carrito',
  `factura_nombre` varchar(100) DEFAULT NULL,
  `factura_correo` varchar(150) DEFAULT NULL,
  `factura_nif` varchar(15) DEFAULT NULL,
  `factura_direccion` varchar(255) DEFAULT NULL,
  `fecha_acepta_condiciones` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_pedido_visitante` (`visitante_id`),
  CONSTRAINT `fk_pedido_visitante` FOREIGN KEY (`visitante_id`) REFERENCES `visitante` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `servicio` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `tipo_solicitud` enum('presupuesto','socorrismo') NOT NULL,
  `importe_fijo` decimal(8,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `solicitud` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `pedido_id` int(11) NOT NULL,
  `servicio_id` int(11) NOT NULL,
  `oferta_id` int(11) DEFAULT NULL,
  `importe` decimal(8,2) NOT NULL,
  `estado` enum('pendiente','confirmada','rechazada','completada') NOT NULL DEFAULT 'pendiente',
  `fecha_solicitud` timestamp NULL DEFAULT current_timestamp(),
  `fecha_confirmacion` timestamp NULL DEFAULT NULL,
  `confirmada_por` int(11) DEFAULT NULL,
  `contacto_nombre` varchar(100) DEFAULT NULL,
  `contacto_correo` varchar(150) DEFAULT NULL,
  `contacto_telefono` varchar(20) DEFAULT NULL,
  `fecha_acepta_privacidad` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_solicitud_pedido` (`pedido_id`),
  KEY `fk_solicitud_servicio` (`servicio_id`),
  KEY `fk_solicitud_oferta` (`oferta_id`),
  KEY `fk_solicitud_admin` (`confirmada_por`),
  CONSTRAINT `fk_solicitud_admin` FOREIGN KEY (`confirmada_por`) REFERENCES `administrador` (`id`),
  CONSTRAINT `fk_solicitud_oferta` FOREIGN KEY (`oferta_id`) REFERENCES `oferta` (`id`),
  CONSTRAINT `fk_solicitud_pedido` FOREIGN KEY (`pedido_id`) REFERENCES `pedido` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_solicitud_servicio` FOREIGN KEY (`servicio_id`) REFERENCES `servicio` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `solicitud_presupuesto` (
  `solicitud_id` int(11) NOT NULL,
  `localidad` varchar(100) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `fecha_hora_visita` datetime DEFAULT NULL,
  PRIMARY KEY (`solicitud_id`),
  CONSTRAINT `fk_sol_presupuesto` FOREIGN KEY (`solicitud_id`) REFERENCES `solicitud` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `solicitud_socorrismo` (
  `solicitud_id` int(11) NOT NULL,
  `direccion_piscina` varchar(255) NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_fin` date NOT NULL,
  `horario` varchar(100) DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  PRIMARY KEY (`solicitud_id`),
  CONSTRAINT `fk_sol_socorrismo` FOREIGN KEY (`solicitud_id`) REFERENCES `solicitud` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `visitante` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `correo` varchar(150) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `nif` varchar(15) DEFAULT NULL,
  `direccion` varchar(255) DEFAULT NULL,
  `fecha_primer_pedido` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_correo` (`correo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS=1;

CREATE TABLE IF NOT EXISTS sesion (
  id     varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  datos  mediumtext NOT NULL,
  caduca datetime NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sesion_caduca (caduca)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
