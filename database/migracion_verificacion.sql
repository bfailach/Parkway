-- =====================================================================
-- Migración: verificación del correo al crear la cuenta
-- No cambia contraseñas ni cierra sesiones. Se puede ejecutar varias veces.
--
--   psql $DB -f database/migracion_verificacion.sql
-- =====================================================================

-- Cuándo se comprobó que el correo es de la persona: con el código al crear la
-- cuenta, al recuperar la contraseña o al entrar con Google. NULL = sin comprobar.
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS correo_verificado TIMESTAMPTZ;

-- Las cuentas del personal las crea un administrador: su correo se da por bueno.
UPDATE usuario SET correo_verificado = now() WHERE rol <> 'CLIENTE' AND correo_verificado IS NULL;

-- Cuentas a la espera del código. La cuenta solo se crea en usuario al
-- confirmarlo, así nadie puede apartar un correo o un documento ajeno.
-- "datos" se borra al usar el código o al vencer; la fila queda un día, solo
-- con huellas, para contar los límites de envío.
CREATE TABLE IF NOT EXISTS registro_pendiente (
    id_solicitud    UUID         PRIMARY KEY,
    correo_huella   CHAR(64)     NOT NULL,
    ip_huella       CHAR(64)     NOT NULL,
    codigo_huella   CHAR(64)     NOT NULL,
    datos           JSONB,
    intentos        SMALLINT     NOT NULL DEFAULT 0,
    fecha_creacion  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    vence           TIMESTAMPTZ  NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_registro_pendiente_correo ON registro_pendiente (correo_huella, fecha_creacion);
CREATE INDEX IF NOT EXISTS ix_registro_pendiente_ip ON registro_pendiente (ip_huella, fecha_creacion);
CREATE INDEX IF NOT EXISTS ix_registro_pendiente_fecha ON registro_pendiente (fecha_creacion);

COMMENT ON TABLE registro_pendiente IS
  'Cuentas de cliente a la espera del código enviado al correo. Se borran después de un día.';
