/**
 * Validaciones de la recuperación de contraseña. Funciones puras, probadas
 * en tests/recuperacion.test.ts.
 */
export function validarSolicitud(body: Record<string, unknown>) {
  const errores: Record<string, string> = {};
  const correo = String(body.correo ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 120) errores.correo = "Correo inválido";
  return { errores, datos: { correo } };
}

/** Identificador de la solicitud y código de 6 dígitos. */
export function validarCodigo(body: Record<string, unknown>) {
  const errores: Record<string, string> = {};
  const solicitud = String(body.solicitud ?? "");
  const codigo = String(body.codigo ?? "").replace(/\s/g, "");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(solicitud)) errores.codigo = "Pida un código nuevo";
  else if (!/^\d{6}$/.test(codigo)) errores.codigo = "El código tiene 6 dígitos";
  return { errores, datos: { solicitud, codigo } };
}

export function validarRestablecer(body: Record<string, unknown>) {
  const { errores, datos } = validarCodigo(body);
  const contrasena = typeof body.contrasena === "string" ? body.contrasena : "";
  if (contrasena.length < 8) errores.contrasena = "Mínimo 8 caracteres";
  else if (!/\d/.test(contrasena) || !/[A-Za-z]/.test(contrasena)) errores.contrasena = "Debe tener letras y números";
  return { errores, datos: { ...datos, contrasena } };
}
