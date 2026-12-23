import type { Canal } from "../validators/recuperacionValidator";

/**
 * Envío de correos y SMS con la API HTTP de Brevo. No se usa SMTP porque el
 * plan gratuito de Render bloquea sus puertos.
 *
 *   BREVO_API_KEY     llave de la API
 *   CORREO_REMITENTE  remitente verificado en Brevo; activa el correo
 *   SMS_REMITENTE     nombre del remitente (máx. 11 letras o números); activa
 *                     los SMS, que Brevo cobra aparte con créditos
 *
 * RECUPERACION_CONSOLA=true escribe los mensajes en la consola en lugar de
 * enviarlos. Es solo para desarrollo y se ignora con NODE_ENV=production o en Render.
 */
export interface Mensaje {
  canal: Canal;
  /** Correo, o celular de 10 dígitos sin prefijo. */
  destino: string;
  asunto: string;
  texto: string;
}

const variable = (n: string) => process.env[n]?.trim() || null;
export const enConsola = () =>
  process.env.RECUPERACION_CONSOLA === "true" && process.env.NODE_ENV !== "production" && !process.env.RENDER;

let envioDePrueba: ((m: Mensaje) => Promise<void>) | null = null;

/** Solo para pruebas: reemplaza el envío real. */
export function usarEnvioDePrueba(fn: typeof envioDePrueba) {
  envioDePrueba = fn;
}

export function canalesDisponibles() {
  if (envioDePrueba || enConsola()) return { correo: true, celular: true };
  const llave = Boolean(variable("BREVO_API_KEY"));
  return { correo: llave && Boolean(variable("CORREO_REMITENTE")), celular: llave && Boolean(variable("SMS_REMITENTE")) };
}

export async function enviarMensaje(m: Mensaje): Promise<void> {
  if (envioDePrueba) return envioDePrueba(m);
  if (enConsola()) {
    console.log(`[mensajería] ${m.canal} para ${m.destino}: ${m.texto}`); // eslint-disable-line no-console
    return;
  }
  const [ruta, cuerpo] =
    m.canal === "CORREO"
      ? ["smtp/email", { sender: { name: "Parkway", email: variable("CORREO_REMITENTE") }, to: [{ email: m.destino }], subject: m.asunto, textContent: m.texto }]
      : ["transactionalSMS/send", { sender: variable("SMS_REMITENTE"), recipient: `57${m.destino}`, content: m.texto, type: "transactional" }];
  const res = await fetch(`https://api.brevo.com/v3/${ruta}`, {
    method: "POST",
    headers: { "api-key": variable("BREVO_API_KEY") ?? "", "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Solo el código de error: el mensaje de Brevo puede repetir el destinatario.
    const { code } = (await res.json().catch(() => ({}))) as { code?: string };
    throw new Error(`Brevo respondió ${res.status}${code ? ` (${code})` : ""}`);
  }
}
