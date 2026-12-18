-- MONFERGRA · 18/12/2026 · Añade la persona de contacto al perfil de cliente en una v2.
-- Haz una copia, selecciona la base v2 e importa el bloque completo una sola vez, sin --force.
-- Si ya se aplicó, ck_ya_existe_persona_contacto detiene la importación antes del ALTER.
DROP TEMPORARY TABLE IF EXISTS _comprobacion_18_12;
CREATE TEMPORARY TABLE _comprobacion_18_12 (
  pendiente TINYINT NOT NULL,
  CONSTRAINT ck_ya_existe_persona_contacto CHECK (pendiente = 1)
) ENGINE=InnoDB;
INSERT INTO _comprobacion_18_12 (pendiente)
SELECT COUNT(*) = 0 FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'cliente' AND COLUMN_NAME = 'persona_contacto';
DROP TEMPORARY TABLE _comprobacion_18_12;

ALTER TABLE cliente ADD COLUMN persona_contacto varchar(100) DEFAULT NULL AFTER nombre;
