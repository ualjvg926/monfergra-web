-- MONFERGRA · Cambios del modelo del 09/12 para una base `monfergra` que ya existe (MariaDB 10.4+).
-- Una base nueva no lo necesita: monfergra.sql ya los incluye. No borra nada y se puede importar varias veces.
--
-- solicitud.contacto_*: nombre, correo y teléfono que se escribieron en cada solicitud del carrito.
-- Antes solo se guardaba el teléfono de la primera, y las demás salían a nombre de quien facturaba.
-- Las solicitudes que ya existen los dejan vacíos y el panel sigue mostrando los datos de facturación.

USE monfergra;

ALTER TABLE solicitud
  ADD COLUMN IF NOT EXISTS contacto_nombre varchar(100) DEFAULT NULL AFTER confirmada_por,
  ADD COLUMN IF NOT EXISTS contacto_correo varchar(150) DEFAULT NULL AFTER contacto_nombre,
  ADD COLUMN IF NOT EXISTS contacto_telefono varchar(20) DEFAULT NULL AFTER contacto_correo;
