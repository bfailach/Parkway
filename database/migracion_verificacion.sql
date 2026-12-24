-- =====================================================================
-- Migración: correo verificado
-- No cambia contraseñas ni cierra sesiones. Se puede ejecutar varias veces.
--
--   psql $DB -f database/migracion_verificacion.sql
-- =====================================================================

-- Cuándo se comprobó que el correo es de la persona: al entrar con Google o al
-- recuperar la contraseña con el código. NULL = sin comprobar.
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS correo_verificado TIMESTAMPTZ;

-- Las cuentas del personal las crea un administrador: su correo se da por bueno.
UPDATE usuario SET correo_verificado = now() WHERE rol <> 'CLIENTE' AND correo_verificado IS NULL;
