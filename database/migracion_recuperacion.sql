-- =====================================================================
-- Migración: recuperación de contraseña por correo o celular
-- Solo agrega. No modifica datos existentes. Se puede ejecutar varias veces.
--
--   psql $DB -f database/migracion_recuperacion.sql
-- =====================================================================

-- Las sesiones emitidas antes de esta fecha dejan de valer. Se actualiza al
-- restablecer la contraseña, para cerrar las sesiones que hubiera abiertas.
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS sesiones_desde TIMESTAMPTZ;

-- Cada solicitud guarda solo huellas (HMAC): ni el código ni el correo o
-- celular quedan en texto. id_usuario es NULL si el contacto no corresponde a
-- una cuenta; se guarda igual para que los límites no revelen quién la tiene.
CREATE TABLE IF NOT EXISTS recuperacion_contrasena (
    id_solicitud    UUID         PRIMARY KEY,
    id_usuario      INT          REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    canal           VARCHAR(10)  NOT NULL CHECK (canal IN ('CORREO', 'CELULAR')),
    contacto_huella CHAR(64)     NOT NULL,
    codigo_huella   CHAR(64)     NOT NULL,
    intentos        SMALLINT     NOT NULL DEFAULT 0,
    fecha_creacion  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    vence           TIMESTAMPTZ  NOT NULL,
    usada           TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_recuperacion_contacto ON recuperacion_contrasena (contacto_huella, fecha_creacion);
CREATE INDEX IF NOT EXISTS ix_recuperacion_fecha ON recuperacion_contrasena (fecha_creacion);

COMMENT ON TABLE recuperacion_contrasena IS
  'Solicitudes para restablecer la contraseña. Se borran después de un día.';
