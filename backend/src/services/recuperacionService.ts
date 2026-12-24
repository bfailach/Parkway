import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../db/pool";
import { AppError, badRequest } from "../errors/AppError";
import { secretoInterno } from "../distribuido/llaves";
import { JWT_SECRET } from "../middlewares/auth";
import * as repo from "../repositories/recuperacionRepository";
import { transactionManager } from "../transactions/transactionManager";
import { validarRestablecer, validarSolicitud } from "../validators/recuperacionValidator";
import { correoHabilitado, enConsola, enviarCorreo } from "./mensajeriaService";

/**
 * Recuperación de contraseña por correo.
 *
 * 1. El usuario pide un código de 6 dígitos. La respuesta es la misma exista
 *    o no la cuenta, para no revelar qué correos están registrados.
 * 2. Con el código y el identificador de la solicitud define la contraseña
 *    nueva. Se cierran las demás sesiones y queda en la bitácora.
 *
 * El identificador solo lo recibe quien pidió el código: otra persona no
 * puede gastar sus intentos.
 */
export const MINUTOS_CODIGO = 10;
export const MAX_INTENTOS = 5;
export const ESPERA_SEGUNDOS = 60;
const MAX_POR_HORA = 5;
const MAX_POR_DIA = 10;

const huella = (...partes: string[]) =>
  crypto.createHmac("sha256", secretoInterno(JWT_SECRET())).update(["recuperacion", ...partes].join("|")).digest("hex");

export const configuracion = () => ({ habilitada: correoHabilitado() });

export async function solicitar(body: Record<string, unknown>) {
  const { errores, datos } = validarSolicitud(body);
  if (Object.keys(errores).length) throw badRequest("Revise los campos del formulario", errores);
  const { correo } = datos;
  if (!correoHabilitado()) throw new AppError(404, "La recuperación de contraseña no está habilitada");

  const id = crypto.randomUUID();
  const codigo = String(crypto.randomInt(1_000_000)).padStart(6, "0");
  const correoHuella = huella("correo", correo);
  let idUsuario: number | null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const previas = await repo.solicitudesRecientes(client, correoHuella);
    if (previas.segundos !== null && previas.segundos < ESPERA_SEGUNDOS) {
      throw new AppError(429, `Espere ${Math.ceil(ESPERA_SEGUNDOS - previas.segundos)} segundos para pedir otro código`);
    }
    if (previas.hora >= MAX_POR_HORA || previas.dia >= MAX_POR_DIA) {
      throw new AppError(429, "Pidió demasiados códigos. Intente más tarde.");
    }
    idUsuario = await repo.buscarCuenta(client, correo);
    await repo.crear(client, {
      id, correoHuella, idUsuario, codigoHuella: huella("codigo", id, codigo), minutos: MINUTOS_CODIGO,
    });
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }

  // A las cuentas de ejemplo (dominio reservado .test) no se les envía nada.
  if (idUsuario !== null && (!correo.endsWith(".test") || enConsola())) {
    // Sin esperar el envío: si la respuesta tardara más, revelaría que la cuenta existe.
    enviarCorreo({
      destino: correo,
      asunto: "Código para restablecer tu contraseña de Parkway",
      texto: `Tu código para restablecer la contraseña de Parkway es ${codigo}.\n\nVence en ${MINUTOS_CODIGO} minutos. No lo compartas con nadie.\n\nSi no lo pediste, ignora este mensaje: tu contraseña no ha cambiado.`,
    }).catch((e) => console.error("No se pudo enviar el código de recuperación:", (e as Error).message)); // eslint-disable-line no-console
  }
  return { solicitud: id, minutos: MINUTOS_CODIGO, esperaSegundos: ESPERA_SEGUNDOS };
}

/** Cambia la contraseña y devuelve la cuenta para iniciar la sesión. */
export async function restablecer(body: Record<string, unknown>) {
  const { errores, datos } = validarRestablecer(body);
  if (Object.keys(errores).length) throw badRequest("Revise los campos del formulario", errores);

  const invalido = () => badRequest("El código no es correcto o ya venció", { codigo: "Revise el código o pida uno nuevo" });
  const s = await repo.gastarIntento(datos.solicitud, MAX_INTENTOS);
  if (!s) throw invalido();
  const recibida = Buffer.from(huella("codigo", datos.solicitud.toLowerCase(), datos.codigo));
  const correcta = crypto.timingSafeEqual(recibida, Buffer.from(s.codigo_huella));
  if (!correcta || s.id_usuario === null) throw invalido();

  const idUsuario = s.id_usuario;
  const hash = await bcrypt.hash(datos.contrasena, 10);
  return transactionManager.ejecutar(
    idUsuario,
    "RECUPERAR_CONTRASENA",
    "usuario",
    async (client) => {
      if (!(await repo.consumir(client, datos.solicitud, idUsuario))) throw invalido();
      // El "iat" de los tokens va en segundos: se compara con la misma precisión y el mismo reloj.
      const usuario = await repo.cambiarContrasena(client, idUsuario, hash, new Date(Math.floor(Date.now() / 1000) * 1000));
      if (!usuario) throw invalido();
      return usuario;
    },
    { idEntidad: () => idUsuario }
  );
}
