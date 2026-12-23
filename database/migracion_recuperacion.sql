-- =====================================================================
-- Migración: recuperación de contraseña por correo
-- No modifica las cuentas existentes. Se puede ejecutar varias veces.
--
--   psql $DB -f database/migracion_recuperacion.sql
-- =====================================================================

-- Las sesiones emitidas antes de esta fecha dejan de valer. Se actualiza al
-- restablecer la contraseña, para cerrar las sesiones que hubiera abiertas.
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS sesiones_desde TIMESTAMPTZ;

-- Cada solicitud guarda solo huellas (HMAC): ni el código ni el correo
-- quedan en texto. id_usuario es NULL si el correo no corresponde a
-- una cuenta; se guarda igual para que los límites no revelen quién la tiene.
CREATE TABLE IF NOT EXISTS recuperacion_contrasena (
    id_solicitud    UUID         PRIMARY KEY,
    id_usuario      INT          REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    correo_huella   CHAR(64)     NOT NULL,
    codigo_huella   CHAR(64)     NOT NULL,
    intentos        SMALLINT     NOT NULL DEFAULT 0,
    fecha_creacion  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    vence           TIMESTAMPTZ  NOT NULL,
    usada           TIMESTAMPTZ
);

-- La primera versión de la tabla también admitía el celular: se convierte a la actual.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = current_schema() AND table_name = 'recuperacion_contrasena' AND column_name = 'canal') THEN
        DELETE FROM recuperacion_contrasena WHERE canal = 'CELULAR';
        ALTER TABLE recuperacion_contrasena DROP COLUMN canal;
        ALTER TABLE recuperacion_contrasena RENAME COLUMN contacto_huella TO correo_huella;
        ALTER INDEX IF EXISTS ix_recuperacion_contacto RENAME TO ix_recuperacion_correo;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_recuperacion_correo ON recuperacion_contrasena (correo_huella, fecha_creacion);
CREATE INDEX IF NOT EXISTS ix_recuperacion_fecha ON recuperacion_contrasena (fecha_creacion);

COMMENT ON TABLE recuperacion_contrasena IS
  'Solicitudes para restablecer la contraseña. Se borran después de un día.';
