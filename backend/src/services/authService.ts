import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { SignOptions } from "jsonwebtoken";
import { firmarToken } from "../distribuido/llaves";
import * as usuarioRepository from "../repositories/usuarioRepository";
import { badRequest, unauthorized, forbidden } from "../errors/AppError";
import { JWT_SECRET, UsuarioToken } from "../middlewares/auth";
import { olvidarFallos, registrarFallo, verificarIntentos } from "./intentosService";
import * as google from "./googleService";
import * as recuperacion from "./recuperacionService";
import * as registro from "./registroService";

// Hash de una contraseña que nadie tiene. Se compara cuando el correo no existe,
// para que la respuesta tarde lo mismo y no revele qué correos están registrados.
const HASH_FALSO = bcrypt.hashSync(randomBytes(24).toString("hex"), 10);

/** Iniciar sesión. */
export async function iniciarSesion(correo: unknown, contrasena: unknown, ip = "") {
  const errores: Record<string, string> = {};
  const c = String(correo ?? "").trim();
  const p = String(contrasena ?? "");
  if (!c) errores.correo = "El correo es obligatorio";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) errores.correo = "Correo inválido";
  if (!p) errores.contrasena = "La contraseña es obligatoria";
  if (Object.keys(errores).length) throw badRequest("Revise los campos del formulario", errores);

  const cuenta = c.toLowerCase();
  await verificarIntentos(cuenta, ip);
  const usuario = await usuarioRepository.buscarPorCorreo(c);
  const coincide = await bcrypt.compare(p, usuario?.contrasena_hash ?? HASH_FALSO);
  // Mismo mensaje si el correo no existe o la contraseña falla, para no
  // revelar qué correos están registrados.
  if (!usuario || !coincide) {
    await registrarFallo(cuenta, ip);
    throw unauthorized("Correo o contraseña incorrectos");
  }
  if (usuario.estado !== "ACTIVO") throw forbidden("El usuario está inactivo o bloqueado");
  await olvidarFallos(cuenta, ip);

  return emitirSesion(usuario);
}

function emitirSesion(usuario: { id_usuario: number; nombre: string; rol: UsuarioToken["rol"]; correo: string; turno: string | null }) {
  const payload: UsuarioToken = { id_usuario: usuario.id_usuario, nombre: usuario.nombre, rol: usuario.rol };
  const token = firmarToken(payload, JWT_SECRET(), (process.env.JWT_EXPIRES_IN || "8h") as SignOptions["expiresIn"]);
  return { token, usuario: { ...payload, correo: usuario.correo, turno: usuario.turno } };
}

/** Creación de cuenta de cliente: pide confirmar el correo, o inicia la sesión si no hay envío de correos. */
export async function registrarCliente(body: Record<string, unknown>, ip = "") {
  const r = await registro.registrar(body, ip);
  return "usuario" in r ? emitirSesion(r.usuario) : r.verificacion;
}

/** Crea la cuenta con el código recibido e inicia la sesión. */
export async function confirmarRegistro(body: Record<string, unknown>) {
  return emitirSesion(await registro.confirmar(body));
}

/** Inicio de sesión o creación de cuenta con Google (ver googleService). */
export function ingresarConGoogle(body: Record<string, unknown>) {
  return google.ingresarConGoogle(body, emitirSesion) as Promise<ReturnType<typeof emitirSesion>>;
}

/** Define una contraseña nueva con el código recibido e inicia la sesión. */
export async function restablecerContrasena(body: Record<string, unknown>) {
  return emitirSesion(await recuperacion.restablecer(body));
}

/** Client ID público para el botón de Google; null si no está configurado. */
export const configuracionGoogle = () => ({ clientId: google.clienteGoogle() });
