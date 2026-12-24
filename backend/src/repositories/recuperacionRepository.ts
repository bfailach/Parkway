import { PoolClient } from "pg";
import { pool } from "../db/pool";

/** Cuenta activa con ese correo. */
export async function buscarCuenta(client: PoolClient, correo: string): Promise<number | null> {
  const { rows } = await client.query(`SELECT id_usuario FROM usuario WHERE lower(correo) = $1 AND estado = 'ACTIVO'`, [correo]);
  return rows[0]?.id_usuario ?? null;
}

/** Solicitudes recientes del correo. Lo bloquea para que dos peticiones a la vez no salten el límite. */
export async function solicitudesRecientes(client: PoolClient, huella: string) {
  await client.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [huella]);
  const { rows } = await client.query(
    `SELECT count(*)::int AS dia,
            count(*) FILTER (WHERE fecha_creacion > now() - interval '1 hour')::int AS hora,
            EXTRACT(EPOCH FROM now() - max(fecha_creacion))::float8 AS segundos
       FROM recuperacion_contrasena
      WHERE correo_huella = $1 AND fecha_creacion > now() - interval '1 day'`,
    [huella]
  );
  return rows[0] as { dia: number; hora: number; segundos: number | null };
}

export async function crear(
  client: PoolClient,
  s: { id: string; idUsuario: number | null; correoHuella: string; codigoHuella: string; minutos: number }
) {
  await client.query(`DELETE FROM recuperacion_contrasena WHERE fecha_creacion < now() - interval '1 day'`);
  await client.query(
    `INSERT INTO recuperacion_contrasena (id_solicitud, id_usuario, correo_huella, codigo_huella, vence)
     VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5))`,
    [s.id, s.idUsuario, s.correoHuella, s.codigoHuella, s.minutos]
  );
}

/** Gasta un intento de forma atómica. Devuelve null si la solicitud ya no sirve. */
export async function gastarIntento(id: string, maximo: number) {
  const { rows } = await pool.query(
    `UPDATE recuperacion_contrasena SET intentos = intentos + 1
      WHERE id_solicitud = $1 AND intentos < $2 AND usada IS NULL AND vence > now()
      RETURNING id_usuario, codigo_huella`,
    [id, maximo]
  );
  return (rows[0] ?? null) as { id_usuario: number | null; codigo_huella: string } | null;
}

/** Marca la solicitud como usada y anula las demás del usuario. False si otra petición la usó antes. */
export async function consumir(client: PoolClient, id: string, idUsuario: number): Promise<boolean> {
  const r = await client.query(
    `UPDATE recuperacion_contrasena SET usada = now() WHERE id_solicitud = $1 AND usada IS NULL AND vence > now()`,
    [id]
  );
  if (!r.rowCount) return false;
  await client.query(`UPDATE recuperacion_contrasena SET usada = now() WHERE id_usuario = $1 AND usada IS NULL`, [idUsuario]);
  return true;
}

/** Cambia la contraseña, cierra las sesiones anteriores a `desde` y da el correo por verificado. Null si la cuenta ya no está activa. */
export async function cambiarContrasena(client: PoolClient, idUsuario: number, hash: string, desde: Date) {
  const { rows } = await client.query(
    `UPDATE usuario SET contrasena_hash = $2, sesiones_desde = $3, correo_verificado = COALESCE(correo_verificado, now())
      WHERE id_usuario = $1 AND estado = 'ACTIVO'
      RETURNING id_usuario, nombre, correo, rol, turno`,
    [idUsuario, hash, desde]
  );
  return rows[0] ?? null;
}
