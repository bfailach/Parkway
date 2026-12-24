-- =====================================================================
-- Migración: integridad de las reservas
-- Una placa y un espacio tienen a lo sumo una reserva ACTIVA. El backend ya
-- lo cumple con bloqueos de fila; estos índices lo garantizan en la base,
-- igual que con los registros abiertos. Se puede ejecutar varias veces.
--
--   psql $DB -f database/migracion_integridad.sql
-- =====================================================================

-- Si una base anterior tuviera reservas repetidas, queda activa la más reciente
-- de cada placa y de cada espacio, y las demás se cancelan. Un espacio que se
-- queda sin reserva activa vuelve a estar libre.
WITH repetidas AS (
    SELECT id_reserva,
           row_number() OVER (PARTITION BY placa      ORDER BY fecha_inicio DESC, id_reserva DESC) AS n_placa,
           row_number() OVER (PARTITION BY id_espacio ORDER BY fecha_inicio DESC, id_reserva DESC) AS n_espacio
      FROM reserva WHERE estado = 'ACTIVA'
)
UPDATE reserva r SET estado = 'CANCELADA'
  FROM repetidas x
 WHERE x.id_reserva = r.id_reserva AND (x.n_placa > 1 OR x.n_espacio > 1);

UPDATE espacio e SET estado = 'LIBRE', version = version + 1
 WHERE e.estado = 'RESERVADO'
   AND NOT EXISTS (SELECT 1 FROM reserva r WHERE r.id_espacio = e.id_espacio AND r.estado = 'ACTIVA');

CREATE UNIQUE INDEX IF NOT EXISTS ux_reserva_activa_por_placa   ON reserva (placa)      WHERE estado = 'ACTIVA';
CREATE UNIQUE INDEX IF NOT EXISTS ux_reserva_activa_por_espacio ON reserva (id_espacio) WHERE estado = 'ACTIVA';

-- La consulta de reservas vencidas corre cada 30 segundos y en cada ingreso.
CREATE INDEX IF NOT EXISTS idx_reserva_vencimiento ON reserva (fecha_fin) WHERE estado = 'ACTIVA';
