-- MONFERGRA · Los tres servicios de la web, para el HOSTING. Importar DESPUÉS de modelo/monfergra_hosting.sql,
-- en la misma base (este archivo no elige ninguna). Sin estas filas la web no tiene catálogo y no se puede añadir
-- nada al carrito.
--
-- ANTES DE IMPORTAR hay que sustituir los tres marcadores __IMPORTE_…__ por el importe fijo que se cobra por cada
-- servicio, con punto decimal (por ejemplo 60.00). Los importes los confirma el cliente: se preguntan a Juan.
-- Mientras quede algún marcador la importación falla y no se guarda nada: así no sale a producción un importe de prueba.
-- Los nombres hay que dejarlos tal cual: la vista busca cada servicio por su nombre.
--
-- Se puede importar más de una vez (no duplica filas). Para cambiar un importe más adelante:
--   UPDATE servicio SET importe_fijo = 65.00 WHERE nombre = 'Piscinas';
INSERT INTO servicio (nombre, tipo_solicitud, importe_fijo) VALUES
 ('Obras y mantenimiento', 'presupuesto', __IMPORTE_OBRAS_Y_MANTENIMIENTO__),
 ('Piscinas', 'presupuesto', __IMPORTE_PISCINAS__),
 ('Socorrismo', 'socorrismo', __IMPORTE_SOCORRISMO__)
ON DUPLICATE KEY UPDATE nombre = nombre;
