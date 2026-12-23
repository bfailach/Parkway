import { FormEvent, useEffect, useState } from "react";
import { api, ApiError, CanalesRecuperacion, sesion, Usuario } from "../lib/api";

type Canal = "CORREO" | "CELULAR";

/**
 * Recuperación de contraseña en dos pasos: pedir el código por correo o
 * celular, y escribirlo junto con la contraseña nueva. Al terminar inicia la
 * sesión. El servidor responde igual exista o no la cuenta, por eso los
 * textos dicen "si hay una cuenta".
 */
export function RecuperarContrasena({ canales, correoInicial, onIngresar, onVolver }: {
  canales: CanalesRecuperacion;
  correoInicial: string;
  onIngresar: (u: Usuario) => void;
  onVolver: () => void;
}) {
  const [canal, setCanal] = useState<Canal>(canales.correo ? "CORREO" : "CELULAR");
  const [correo, setCorreo] = useState(correoInicial);
  const [celular, setCelular] = useState("");
  const [solicitud, setSolicitud] = useState<{ id: string; minutos: number } | null>(null);
  const [codigo, setCodigo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [espera, setEspera] = useState(0);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const contacto = canal === "CORREO" ? correo.trim() : celular.trim();

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function ejecutar(accion: () => Promise<void>, porDefecto: string) {
    setEnviando(true);
    setErrores({});
    setMensaje(null);
    try {
      await accion();
    } catch (ex) {
      if (ex instanceof ApiError) {
        setErrores(ex.campos);
        setMensaje(ex.message);
      } else setMensaje(porDefecto);
    } finally {
      setEnviando(false);
    }
  }

  const pedir = () =>
    ejecutar(async () => {
      const r = await api.pedirCodigo(canal, contacto);
      setSolicitud({ id: r.solicitud, minutos: r.minutos });
      setCodigo("");
      setEspera(r.esperaSegundos);
    }, "No se pudo enviar el código");

  function enviarContacto(e: FormEvent) {
    e.preventDefault();
    const valido = canal === "CORREO"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto)
      : /^(\+?57)?3\d{9}$/.test(contacto.replace(/[\s().-]/g, ""));
    setMensaje(null);
    if (!valido) return setErrores({ contacto: canal === "CORREO" ? "Correo inválido" : "Escriba un celular colombiano de 10 dígitos" });
    pedir();
  }

  function enviarContrasena(e: FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!/^\d{6}$/.test(codigo)) err.codigo = "El código tiene 6 dígitos";
    if (contrasena.length < 8) err.contrasena = "Mínimo 8 caracteres";
    else if (!/\d/.test(contrasena) || !/[A-Za-z]/.test(contrasena)) err.contrasena = "Debe tener letras y números";
    if (confirmar !== contrasena) err.confirmar = "Las contraseñas no coinciden";
    setErrores(err);
    setMensaje(null);
    if (Object.keys(err).length) return;
    ejecutar(async () => {
      const r = await api.restablecerContrasena(solicitud!.id, codigo, contrasena);
      sesion.guardar(r.token);
      onIngresar(r.usuario);
    }, "No se pudo cambiar la contraseña");
  }

  const campo = (k: string, rotulo: string, valor: string, cambiar: (v: string) => void, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="campo" key={k}>
      <span className="campo-rotulo">{rotulo}</span>
      <input value={valor} onChange={(e) => cambiar(e.target.value)} aria-invalid={!!errores[k]} {...props} />
      {errores[k] && <span className="campo-error">{errores[k]}</span>}
    </label>
  );
  const alerta = mensaje && <p className="alerta alerta-error" role="alert">{mensaje}</p>;
  const volver = (
    <p className="login-alterno">
      <button type="button" className="enlace" onClick={onVolver}>Volver a ingresar</button>
    </p>
  );

  if (solicitud) {
    return (
      <form className="login-form" onSubmit={enviarContrasena} noValidate>
        <h1 className="display-2">Nueva contraseña</h1>
        <p className="login-sub" role="status">
          Si hay una cuenta con {contacto}, te llegará un código de 6 dígitos. Vence en {solicitud.minutos} minutos.
          {canal === "CORREO" ? " Revisa también el correo no deseado." : canales.correo && " Si no llega, intenta con tu correo."}
        </p>
        {alerta}
        {campo("codigo", "Código", codigo, (v) => setCodigo(v.replace(/\D/g, "").slice(0, 6)), { inputMode: "numeric", autoComplete: "one-time-code", autoFocus: true })}
        {campo("contrasena", "Contraseña nueva", contrasena, setContrasena, { type: "password", autoComplete: "new-password" })}
        {campo("confirmar", "Repetir contraseña", confirmar, setConfirmar, { type: "password", autoComplete: "new-password" })}
        <button className="boton boton-primario boton-ancho" disabled={enviando}>{enviando ? "Un momento..." : "Cambiar contraseña"}</button>
        <p className="login-alterno">
          {espera > 0 ? `Puedes pedir otro código en ${espera} s.` : (
            <button type="button" className="enlace" disabled={enviando} onClick={pedir}>Enviar otro código</button>
          )}
        </p>
        <p className="login-alterno">
          <button type="button" className="enlace" onClick={() => { setSolicitud(null); setErrores({}); setMensaje(null); }}>
            {canales.correo && canales.celular ? "Usar otro correo o celular" : canales.correo ? "Usar otro correo" : "Usar otro celular"}
          </button>
        </p>
        {volver}
      </form>
    );
  }

  return (
    <form className="login-form" onSubmit={enviarContacto} noValidate>
      <h1 className="display-2">Recuperar contraseña</h1>
      <p className="login-sub">Te enviamos un código para que definas una contraseña nueva.</p>
      {alerta}
      {canales.correo && canales.celular && (
        <div className="campo">
          <span className="campo-rotulo">Recibir el código por</span>
          <div className="segmentos" role="radiogroup" aria-label="Recibir el código por">
            {(["CORREO", "CELULAR"] as const).map((c) => (
              <label key={c} className="segmento">
                <input type="radio" name="canal" checked={canal === c} onChange={() => { setCanal(c); setErrores({}); setMensaje(null); }} />
                <span>{c === "CORREO" ? "Correo" : "Celular"}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {canal === "CORREO"
        ? campo("contacto", "Correo de tu cuenta", correo, setCorreo, { type: "email", autoComplete: "username" })
        : campo("contacto", "Celular de tu cuenta", celular, setCelular, { type: "tel", inputMode: "tel", autoComplete: "tel" })}
      <button className="boton boton-primario boton-ancho" disabled={enviando}>{enviando ? "Enviando..." : "Enviar código"}</button>
      {volver}
    </form>
  );
}
