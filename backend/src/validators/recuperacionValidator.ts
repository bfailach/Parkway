/**
 * Validaciones de la recuperación de contraseña. Funciones puras, probadas
 * en tests/recuperacion.test.ts.
 */
export type Canal = "CORREO" | "CELULAR";

/**
 * Celular colombiano en 10 dígitos (3001234567), o null si no lo es. Acepta
 * espacios, guiones, paréntesis y el prefijo +57. Solo se envían SMS a
 * celulares de Colombia: así nadie puede generar cobros con números del exterior.
 */
export function normalizarCelular(valor: unknown): string | null {
  const m = /^(?:\+?57)?(3\d{9})$/.exec(String(valor ?? "").replace(/[\s().-]/g, ""));
  return m ? m[1] : null;
}

export function validarSolicitud(body: Record<string, unknown>) {
  const errores: Record<string, string> = {};
  const canal: Canal = body.canal === "CELULAR" ? "CELULAR" : "CORREO";
  let contacto = "";
  if (body.canal !== "CORREO" && body.canal !== "CELULAR") errores.canal = "Elija correo o celular";
  else if (canal === "CELULAR") {
    contacto = normalizarCelular(body.contacto) ?? "";
    if (!contacto) errores.contacto = "Escriba un celular colombiano de 10 dígitos";
  } else {
    contacto = String(body.contacto ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto) || contacto.length > 120) errores.contacto = "Correo inválido";
  }
  return { errores, datos: { canal, contacto } };
}

export function validarRestablecer(body: Record<string, unknown>) {
  const errores: Record<string, string> = {};
  const solicitud = String(body.solicitud ?? "");
  const codigo = String(body.codigo ?? "").replace(/\s/g, "");
  const contrasena = typeof body.contrasena === "string" ? body.contrasena : "";
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(solicitud)) errores.codigo = "Pida un código nuevo";
  else if (!/^\d{6}$/.test(codigo)) errores.codigo = "El código tiene 6 dígitos";
  if (contrasena.length < 8) errores.contrasena = "Mínimo 8 caracteres";
  else if (!/\d/.test(contrasena) || !/[A-Za-z]/.test(contrasena)) errores.contrasena = "Debe tener letras y números";
  return { errores, datos: { solicitud, codigo, contrasena } };
}
