-- Usuario local de la aplicación (solo desarrollo). Debe coincidir con .env
CREATE USER IF NOT EXISTS 'monfergra_app'@'localhost' IDENTIFIED BY 'clave_de_desarrollo';
GRANT ALL PRIVILEGES ON monfergra.* TO 'monfergra_app'@'localhost';
FLUSH PRIVILEGES;
