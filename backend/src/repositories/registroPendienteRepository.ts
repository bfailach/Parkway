import { PoolClient } from "pg";
import { pool } from "../db/pool";

/** Lo necesario para crear la cuenta cuando se confirme el código. La contraseña ya va cifrada. */
export interface CuentaPendiente {
  nombre: string;
  documento: string;
  correo: string;
  telefono?: string;
  hash: string;
  comunicaciones: boolean;
}

/** Códigos recientes para el correo y para la dirección. Los bloquea para que dos peticiones a la vez no salten el límite. */
export async function recientes(client: PoolClient, correoHuella: string, ipHuella: string) {
  // Siempre en el mismo orden, para que dos peticiones no se bloqueen entre sí.
  for (const h of [correoHuella, ipHuella].sort()) await client.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [h]);
  const { rows } = await client.query(
    `SELECT count(*) FILTER (WHERE correo_huella = $1)::int AS dia,
            count(*) FILTER (WHERE correo_huella = $1 AND fecha_creacion > now() - interval '1 hour')::int AS hora,
            EXTRACT(EPOCH FROM now() - max(fecha_creacion) FILTER (WHERE correo_huella = $1))::float8 AS segundos,
            count(*) FILTER (WHERE ip_huella = $2 AND fecha_creacion > now() - interval '1 hour')::int AS origen
       FROM registro_pendiente
      WHERE (correo_huella = $1 OR ip_huella = $2) AND fecha_creacion > now() - interval '1 day'`,
    [correoHuella, ipHuella]
  );
  return rows[0] as { dia: number; hora: number; segundos: number | null; origen: number };
}

export async function crear(
  client: PoolClient,
  s: { id: string; correoHuella: string; ipHuella: string; codigoHuella: string; datos: CuentaPendiente; minutos: number }
) {
  await client.query(
    `INSERT INTO registro_pendiente (id_solicitud, correo_huella, ip_huella, codigo_huella, datos, vence)
     VALUES ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))`,
    [s.id, s.correoHuella, s.ipHuella, s.codigoHuella, JSON.stringify(s.datos), s.minutos]
  );
}

/** Quita una solicitud cuyo correo no se pudo enviar, para que se pueda pedir otro sin esperar. */
export async function anular(id: string) {
  await pool.query(`DELETE FROM registro_pendiente WHERE id_solicitud = $1`, [id]);
}

/** Gasta un intento de forma atómica. Devuelve null si la solicitud ya no sirve. */
export async function gastarIntento(id: string, maximo: number) {
  const { rows } = await pool.query(
    `UPDATE registro_pendiente SET intentos = intentos + 1
      WHERE id_solicitud = $1 AND intentos < $2 AND datos IS NOT NULL AND vence > now()
      RETURNING codigo_huella`,
    [id, maximo]
  );
  return (rows[0]?.codigo_huella ?? null) as string | null;
}

/** Toma los datos y los borra. Null si otra petición los usó antes o el código venció. */
export async function consumir(client: PoolClient, id: string): Promise<CuentaPendiente | null> {
  const { rows } = await client.query(
    `SELECT datos FROM registro_pendiente WHERE id_solicitud = $1 AND datos IS NOT NULL AND vence > now() FOR UPDATE`,
    [id]
  );
  if (!rows[0]) return null;
  await client.query(`UPDATE registro_pendiente SET datos = NULL WHERE id_solicitud = $1`, [id]);
  return rows[0].datos;
}

/** Borra los datos personales de los códigos vencidos y las solicitudes de más de un día. */
export async function limpiar() {
  await pool.query(`UPDATE registro_pendiente SET datos = NULL WHERE datos IS NOT NULL AND vence <= now()`);
  await pool.query(`DELETE FROM registro_pendiente WHERE fecha_creacion < now() - interval '1 day'`);
}

/** Correo o documento que ya tienen cuenta. */
export async function duplicado(correo: string, documento: string): Promise<"correo" | "documento" | null> {
  const { rows } = await pool.query(
    `SELECT lower(correo) = $1 AS correo FROM usuario WHERE lower(correo) = $1 OR documento = $2 ORDER BY 1 DESC LIMIT 1`,
    [correo, documento]
  );
  return rows[0] ? (rows[0].correo ? "correo" : "documento") : null;
}
