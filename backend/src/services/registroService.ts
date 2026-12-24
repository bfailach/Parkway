import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../db/pool";
import { AppError, badRequest } from "../errors/AppError";
import { secretoInterno } from "../distribuido/llaves";
import { JWT_SECRET } from "../middlewares/auth";
import * as repo from "../repositories/registroPendienteRepository";
import * as usuarioRepository from "../repositories/usuarioRepository";
import { validarCuenta } from "../validators/clienteValidator";
import { validarCodigo } from "../validators/recuperacionValidator";
import { leerAutorizacion, registrarAlCrearCuenta } from "./consentimientoService";
import { correoHabilitado, enConsola, enviarCorreo } from "./mensajeriaService";

/**
 * Creación de cuenta de cliente con verificación del correo.
 *
 * 1. Los datos quedan a la espera y se envía un código de 6 dígitos al correo.
 * 2. Con el código se crea la cuenta y se inicia la sesión.
 *
 * Si el envío de correos no está configurado (BREVO_API_KEY y
 * CORREO_REMITENTE), la cuenta se crea de una vez y su correo queda sin
 * verificar. En ese caso googleService retira la contraseña cuando el dueño
 * del correo entra con Google.
 */
export const MINUTOS_CODIGO = 10;
export const MAX_INTENTOS = 5;
export const ESPERA_SEGUNDOS = 60;
const MAX_POR_HORA = 5;
const MAX_POR_DIA = 10;
/** Códigos por hora desde una misma dirección, para que nadie use el formulario para enviar correos a otros. */
export const MAX_POR_ORIGEN = 20;

const huella = (...partes: string[]) =>
  crypto.createHmac("sha256", secretoInterno(JWT_SECRET())).update(["registro", ...partes].join("|")).digest("hex");

type Usuario = Awaited<ReturnType<typeof usuarioRepository.crearCliente>>;
export type Registro =
  | { usuario: Usuario }
  | { verificacion: { solicitud: string; correo: string; minutos: number; esperaSegundos: number } };

const YA_EXISTE = { correo: "Ya existe una cuenta con ese correo", documento: "Ya existe una cuenta con ese documento" };

/** Valida los datos y envía el código, o crea la cuenta si no hay envío de correos. */
export async function registrar(body: Record<string, unknown>, ip = ""): Promise<Registro> {
  const v = validarCuenta(body);
  if (!v.valido) {
    const errores = { ...v.errores };
    if (body.aceptaTratamiento !== true) errores.aceptaTratamiento = "Debe autorizar el tratamiento de sus datos para crear la cuenta";
    throw badRequest("Revise los campos del formulario", errores);
  }
  // Ley 1581 de 2012: sin autorización expresa no se crea la cuenta.
  const { comunicaciones } = leerAutorizacion(body);
  const { contrasena, ...datos } = v.datos;

  if (!correoHabilitado()) {
    return { usuario: await crearCuenta({ ...datos, hash: await bcrypt.hash(contrasena, 10), comunicaciones }, false) };
  }
  // Las versiones anteriores de la app esperan la sesión de inmediato y no tienen dónde escribir el código.
  if (body.verificacionCorreo !== true) {
    throw new AppError(409, "Para crear la cuenta hay que confirmar el correo. Actualice la app de Parkway o cree la cuenta desde la página web.");
  }
  const repetido = await repo.duplicado(datos.correo, datos.documento);
  if (repetido) throw new AppError(409, YA_EXISTE[repetido], { [repetido]: YA_EXISTE[repetido] });

  const id = crypto.randomUUID();
  const codigo = String(crypto.randomInt(1_000_000)).padStart(6, "0");
  const hash = await bcrypt.hash(contrasena, 10);
  const correoHuella = huella("correo", datos.correo);
  const ipHuella = huella("ip", ip);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const previas = await repo.recientes(client, correoHuella, ipHuella);
    if (previas.segundos !== null && previas.segundos < ESPERA_SEGUNDOS) {
      throw new AppError(429, `Espere ${Math.ceil(ESPERA_SEGUNDOS - previas.segundos)} segundos para pedir otro código`);
    }
    if (previas.hora >= MAX_POR_HORA || previas.dia >= MAX_POR_DIA || (ip && previas.origen >= MAX_POR_ORIGEN)) {
      throw new AppError(429, "Pidió demasiados códigos. Intente más tarde.");
    }
    await repo.crear(client, {
      id, correoHuella, ipHuella, codigoHuella: huella("codigo", id, codigo), datos: { ...datos, hash, comunicaciones }, minutos: MINUTOS_CODIGO,
    });
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }

  // Al dominio reservado .test (cuentas de ejemplo) no se le envía nada.
  if (!datos.correo.endsWith(".test") || enConsola()) {
    try {
      await enviarCorreo({
        destino: datos.correo,
        asunto: "Código para crear tu cuenta de Parkway",
        // Sin el nombre ni otros datos del formulario: los pudo escribir otra persona.
        texto: `Tu código para crear la cuenta de Parkway es ${codigo}.\n\nVence en ${MINUTOS_CODIGO} minutos. No lo compartas con nadie.\n\nSi no lo pediste, ignora este mensaje: no se creará ninguna cuenta.`,
      });
    } catch (e) {
      console.error("No se pudo enviar el código de verificación:", (e as Error).message); // eslint-disable-line no-console
      await repo.anular(id);
      throw new AppError(503, "No se pudo enviar el código al correo. Intente de nuevo en unos minutos.");
    }
  }
  return { verificacion: { solicitud: id, correo: datos.correo, minutos: MINUTOS_CODIGO, esperaSegundos: ESPERA_SEGUNDOS } };
}

/** Confirma el código y crea la cuenta. */
export async function confirmar(body: Record<string, unknown>): Promise<Usuario> {
  const { errores, datos } = validarCodigo(body);
  if (Object.keys(errores).length) throw badRequest("Revise los campos del formulario", errores);
  const invalido = () => badRequest("El código no es correcto o ya venció", { codigo: "Revise el código o pida uno nuevo" });
  const esperada = await repo.gastarIntento(datos.solicitud, MAX_INTENTOS);
  if (!esperada) throw invalido();
  const recibida = huella("codigo", datos.solicitud.toLowerCase(), datos.codigo);
  if (!crypto.timingSafeEqual(Buffer.from(recibida), Buffer.from(esperada))) throw invalido();
  return crearCuenta(null, true, datos.solicitud, invalido);
}

/** Crea la cuenta y guarda la autorización de datos en una sola transacción. */
async function crearCuenta(cuenta: repo.CuentaPendiente | null, verificado: boolean, solicitud?: string, invalido?: () => Error): Promise<Usuario> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const c = cuenta ?? (await repo.consumir(client, solicitud!));
    if (!c) throw invalido!();
    const usuario = await usuarioRepository.crearCliente({ ...c, verificado }, client);
    await registrarAlCrearCuenta(client, usuario.id_usuario, { comunicaciones: c.comunicaciones });
    await client.query("COMMIT");
    return usuario;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}
