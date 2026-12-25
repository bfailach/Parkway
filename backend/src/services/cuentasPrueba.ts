import bcrypt from "bcryptjs";
import { pool } from "../db/pool";
import * as usuarioRepository from "../repositories/usuarioRepository";

/**
 * Cuentas de ejemplo de database/seed.sql. Sus contraseñas están publicadas en
 * el repositorio, así que solo sirven para desarrollo y demostraciones: hay que
 * activarlas con CUENTAS_PRUEBA=true. Sin esa variable no se muestran en el
 * ingreso y se desactivan al arrancar.
 */
const CUENTAS = [
  { rol: "Operador", correo: "operador1@parkway.test", contrasena: "Operador123*", visible: true },
  { rol: "Operador", correo: "operador2@parkway.test", contrasena: "Operador123*", visible: false },
  { rol: "Administrador", correo: "admin@parkway.test", contrasena: "Admin123*", visible: true },
  { rol: "Cliente", correo: "cliente1@parkway.test", contrasena: "Cliente123*", visible: true },
  { rol: "Cliente", correo: "cliente2@parkway.test", contrasena: "Cliente123*", visible: false },
];

export const cuentasPruebaActivas = () => process.env.CUENTAS_PRUEBA === "true";

/** Las que se muestran en la pantalla de ingreso; ninguna si no están activas. */
export const cuentasVisibles = () =>
  cuentasPruebaActivas() ? CUENTAS.filter((c) => c.visible).map(({ rol, correo, contrasena }) => ({ rol, correo, contrasena })) : [];

/**
 * Desactiva las cuentas de ejemplo que conservan la contraseña publicada. El
 * middleware rechaza también sus sesiones abiertas. Si el administrador de
 * ejemplo es el único activo, se conserva para no dejar el sistema sin
 * administración, y se avisa. Se puede repetir sin efecto.
 */
export async function retirarCuentasPrueba(): Promise<{ desactivadas: string[]; adminConservado: boolean }> {
  const resultado = { desactivadas: [] as string[], adminConservado: false };
  if (cuentasPruebaActivas()) return resultado;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Mismo orden de bloqueo que al editar usuarios: primero los administradores.
    let admins = await usuarioRepository.contarAdministradoresActivos(client);
    const { rows } = await client.query<{ id_usuario: number; correo: string; rol: string; contrasena_hash: string }>(
      `SELECT id_usuario, correo, rol, contrasena_hash FROM usuario
        WHERE correo = ANY($1) AND estado = 'ACTIVO' ORDER BY id_usuario FOR UPDATE`,
      [CUENTAS.map((c) => c.correo)]
    );
    for (const u of rows) {
      const publicada = CUENTAS.find((c) => c.correo === u.correo)!.contrasena;
      if (!(await bcrypt.compare(publicada, u.contrasena_hash))) continue; // ya tiene una contraseña propia
      if (u.rol === "ADMINISTRADOR") {
        if (admins <= 1) {
          resultado.adminConservado = true;
          continue;
        }
        admins -= 1;
      }
      await client.query(`UPDATE usuario SET estado = 'INACTIVO' WHERE id_usuario = $1`, [u.id_usuario]);
      resultado.desactivadas.push(u.correo);
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
  /* eslint-disable no-console */
  if (resultado.desactivadas.length) console.log(`Seguridad: cuentas de prueba desactivadas: ${resultado.desactivadas.join(", ")}`);
  if (resultado.adminConservado) {
    console.error("Seguridad: el único administrador usa la contraseña de ejemplo publicada. Cámbiela, o cree otro administrador y reinicie.");
  }
  /* eslint-enable no-console */
  return resultado;
}
