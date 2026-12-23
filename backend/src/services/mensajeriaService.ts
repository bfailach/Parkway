/**
 * Envío de correos con la API HTTP de Brevo. No se usa SMTP porque el plan
 * gratuito de Render bloquea sus puertos.
 *
 *   BREVO_API_KEY     llave de la API
 *   CORREO_REMITENTE  remitente verificado en Brevo
 *
 * RECUPERACION_CONSOLA=true escribe los correos en la consola en lugar de
 * enviarlos. Es solo para desarrollo y se ignora con NODE_ENV=production o en Render.
 */
export interface Correo {
  destino: string;
  asunto: string;
  texto: string;
}

const variable = (n: string) => process.env[n]?.trim() || null;
export const enConsola = () =>
  process.env.RECUPERACION_CONSOLA === "true" && process.env.NODE_ENV !== "production" && !process.env.RENDER;

let envioDePrueba: ((c: Correo) => Promise<void>) | null = null;

/** Solo para pruebas: reemplaza el envío real. */
export function usarEnvioDePrueba(fn: typeof envioDePrueba) {
  envioDePrueba = fn;
}

export const correoHabilitado = () =>
  Boolean(envioDePrueba || enConsola() || (variable("BREVO_API_KEY") && variable("CORREO_REMITENTE")));

export async function enviarCorreo(c: Correo): Promise<void> {
  if (envioDePrueba) return envioDePrueba(c);
  if (enConsola()) {
    console.log(`[correo] para ${c.destino}: ${c.texto}`); // eslint-disable-line no-console
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": variable("BREVO_API_KEY") ?? "", "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Parkway", email: variable("CORREO_REMITENTE") },
      to: [{ email: c.destino }],
      subject: c.asunto,
      textContent: c.texto,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Solo el código de error: el mensaje de Brevo puede repetir el destinatario.
    const { code } = (await res.json().catch(() => ({}))) as { code?: string };
    throw new Error(`Brevo respondió ${res.status}${code ? ` (${code})` : ""}`);
  }
}
