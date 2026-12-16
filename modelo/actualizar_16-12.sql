-- MONFERGRA · 16/12/2026 · Solo para una v2 anterior a las devoluciones.
-- Selecciona la base v2, haz una copia e importa el bloque completo sin --force.
-- Si ya se aplicó, ck_ya_existe_devuelta_en detiene la importación antes del ALTER.
DROP TEMPORARY TABLE IF EXISTS _comprobacion_16_12;
CREATE TEMPORARY TABLE _comprobacion_16_12 (
  pendiente TINYINT NOT NULL,
  CONSTRAINT ck_ya_existe_devuelta_en CHECK (pendiente = 1)
) ENGINE=InnoDB;
INSERT INTO _comprobacion_16_12 (pendiente)
SELECT COUNT(*) = 0 FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitud' AND COLUMN_NAME = 'devuelta_en';
DROP TEMPORARY TABLE _comprobacion_16_12;

ALTER TABLE solicitud
  ADD COLUMN devuelta_en DATETIME DEFAULT NULL AFTER cobrada,
  ADD COLUMN devuelta_por int DEFAULT NULL AFTER devuelta_en,
  ADD KEY idx_solicitud_devuelta_por (devuelta_por),
  ADD CONSTRAINT fk_solicitud_devuelta_por FOREIGN KEY (devuelta_por) REFERENCES administrador (id) ON DELETE RESTRICT,
  ADD CONSTRAINT ck_solicitud_devolucion CHECK (
    (devuelta_en IS NULL AND devuelta_por IS NULL)
    OR (devuelta_en IS NOT NULL AND estado = 'rechazada' AND cobrada = 1));
