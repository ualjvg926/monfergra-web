-- ADMINISTRADOR DE PRUEBA, solo para desarrollo local. No usar en producción.
-- usuario: admin   contraseña: 34d7f1282488
USE monfergra;
INSERT INTO administrador (usuario, contrasena_hash) VALUES ('admin', '$2b$10$pGoDhIk1Oan6IwY8v/RGSO/9594lJiUc2pgQkYOCcH.2CsaZbpnqK')
ON DUPLICATE KEY UPDATE contrasena_hash = VALUES(contrasena_hash);
