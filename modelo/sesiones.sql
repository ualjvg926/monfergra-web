-- MONFERGRA · Sesiones del servidor (las usa el controlador; no forman parte del diseño de Workbench).
-- Importar DESPUÉS de monfergra.sql. No borra nada y se puede importar varias veces.
USE monfergra;

CREATE TABLE IF NOT EXISTS sesion (
  id     varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  datos  mediumtext NOT NULL,
  caduca datetime NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sesion_caduca (caduca)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
