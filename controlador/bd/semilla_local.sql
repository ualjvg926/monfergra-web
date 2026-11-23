-- DATOS FICTICIOS solo para desarrollar. Importes reales: los confirma Juan / el cliente.
USE monfergra;
INSERT INTO servicio (nombre, tipo_solicitud, importe_fijo) VALUES
 ('Obras y mantenimiento', 'presupuesto', 50.00),
 ('Piscinas', 'presupuesto', 50.00),
 ('Socorrismo', 'socorrismo', 50.00)
ON DUPLICATE KEY UPDATE nombre = nombre;
