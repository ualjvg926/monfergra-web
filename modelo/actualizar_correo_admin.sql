-- Incluido también en actualizar_14-12.sql: basta con importar ese.
-- Ejecutar sobre la base de la web. Compatible con las instalaciones existentes de MariaDB.
ALTER TABLE administrador ADD COLUMN IF NOT EXISTS correo varchar(150) DEFAULT NULL;

-- Sustituir estos valores por el correo real y el usuario de cada administrador.
-- UPDATE administrador SET correo = 'correo@ejemplo.es' WHERE usuario = 'usuario_configurado';
