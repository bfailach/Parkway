import { createHash } from "crypto";
import { borrarContador, leerContador, sumarContador } from "../distribuido/redis";
import { AppError } from "../errors/AppError";

/**
 * Límite de intentos de inicio de sesión.
 *
 * El gateway limita las peticiones por IP, pero el despliegue de un solo nodo
 * (Render) no lo tiene. Aquí se cuentan los intentos fallidos, siempre por
 * cuenta:
 *   - MAX_POR_ORIGEN para una cuenta desde una misma dirección;
 *   - MAX_POR_CUENTA para una cuenta desde cualquier dirección. Es más alto,
 *     para que un tercero no pueda dejar a alguien sin acceso con facilidad.
 *
 * Con Redis la cuenta es común a todas las réplicas; sin Redis, cada nodo
 * lleva la suya en memoria.
 */
export const MAX_POR_ORIGEN = 8;
export const MAX_POR_CUENTA = 50;
export const VENTANA_S = 15 * 60;
const MAX_EN_MEMORIA = 10_000;

const memoria = new Map<string, { n: number; vence: number }>();

// Las llaves llevan una huella: ni Redis ni la memoria guardan correos o direcciones.
const llave = (...partes: string[]) => createHash("sha256").update(partes.join("|")).digest("base64url").slice(0, 32);
const llaves = (correo: string, ip: string) => ({ origen: `login:${llave(correo, ip)}`, cuenta: `login:${llave(correo)}` });

async function leer(clave: string): Promise<number> {
  const enMemoria = memoria.get(clave);
  const local = enMemoria && enMemoria.vence > Date.now() ? enMemoria.n : 0;
  return Math.max(local, (await leerContador(clave)) ?? 0);
}

async function sumar(clave: string) {
  if ((await sumarContador(clave, VENTANA_S)) !== null) return;
  const ahora = Date.now();
  const actual = memoria.get(clave);
  if (actual && actual.vence > ahora) {
    actual.n += 1;
    return;
  }
  if (memoria.size >= MAX_EN_MEMORIA) {
    for (const [k, v] of memoria) if (v.vence <= ahora) memoria.delete(k);
    // Si todas siguen vigentes, sale la más antigua: el mapa nunca crece sin límite.
    if (memoria.size >= MAX_EN_MEMORIA) memoria.delete(memoria.keys().next().value as string);
  }
  memoria.set(clave, { n: 1, vence: ahora + VENTANA_S * 1000 });
}

/** Lanza 429 si la cuenta tiene demasiados intentos fallidos recientes. */
export async function verificarIntentos(correo: string, ip: string) {
  const k = llaves(correo, ip);
  const [origen, cuenta] = await Promise.all([leer(k.origen), leer(k.cuenta)]);
  if (origen >= MAX_POR_ORIGEN || cuenta >= MAX_POR_CUENTA) {
    throw new AppError(429, "Demasiados intentos fallidos. Espere 15 minutos o restablezca su contraseña.");
  }
}

export async function registrarFallo(correo: string, ip: string) {
  const k = llaves(correo, ip);
  await Promise.all([sumar(k.origen), sumar(k.cuenta)]);
}

/** Tras un ingreso correcto se olvidan los fallos de ese origen. */
export async function olvidarFallos(correo: string, ip: string) {
  const { origen } = llaves(correo, ip);
  memoria.delete(origen);
  await borrarContador(origen);
}
