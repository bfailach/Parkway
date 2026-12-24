import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, SolicitudRegistro, Usuario, sesion } from "../lib/api";
import { crearControl, soportaWebGL } from "../three/control";
import type { EspacioMapa } from "../lib/api";
import { esAppNativa } from "../lib/plataforma";
import { BotonAccesibilidad } from "../components/Apariencia";
import { SenalP } from "../components/SenalP";
import { AvisoPrivacidad } from "../components/AvisoPrivacidad";
import { IngresoGoogle } from "../components/IngresoGoogle";
import { RecuperarContrasena } from "../components/RecuperarContrasena";

const Escena = lazy(() => import("../three/Escena"));

const CUENTAS_PRUEBA = [
  { rol: "Operador", correo: "operador1@parkway.test", contrasena: "Operador123*" },
  { rol: "Administrador", correo: "admin@parkway.test", contrasena: "Admin123*" },
  { rol: "Cliente", correo: "cliente1@parkway.test", contrasena: "Cliente123*" },
];

export function Login({ onIngresar, onVolver, modoInicial = "ingresar" }: { onIngresar: (u: Usuario) => void; onVolver: () => void; modoInicial?: "ingresar" | "crear" }) {
  const [modo, setModo] = useState<"ingresar" | "crear" | "recuperar">(modoInicial);
  const [recuperable, setRecuperable] = useState(false);
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [plano, setPlano] = useState<EspacioMapa[]>([]);
  const control = useRef(crearControl("centrada"));
  const webgl = useMemo(soportaWebGL, []);

  useEffect(() => {
    api.plano(1).then(setPlano).catch(() => {});
    api.configuracionRecuperacion().then((c) => setRecuperable(c.habilitada)).catch(() => {});
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!correo.trim()) err.correo = "Escriba su correo";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) err.correo = "El correo no tiene un formato válido";
    if (!contrasena) err.contrasena = "Escriba su contraseña";
    setErrores(err);
    setMensaje(null);
    if (Object.keys(err).length) return;

    setEnviando(true);
    try {
      const r = await api.login(correo.trim(), contrasena);
      sesion.guardar(r.token);
      onIngresar(r.usuario);
    } catch (ex) {
      if (ex instanceof ApiError) {
        setErrores(ex.campos);
        setMensaje(ex.message);
      } else setMensaje("No se pudo iniciar sesión");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      {webgl && plano.length > 0 && (
        <Suspense fallback={null}>
          <Escena className="escena-fondo" espacios={plano} control={control} />
        </Suspense>
      )}
      <main className="login-panel">
        <div className="login-arriba">
          <button className="boton boton-texto login-volver" onClick={onVolver}>{esAppNativa ? "Volver" : "Volver a la portada"}</button>
          <div className="controles">
            <BotonAccesibilidad />
          </div>
        </div>
        {modo === "crear" ? (
          <CrearCuenta onCreada={onIngresar} onIngresar={() => setModo("ingresar")} />
        ) : modo === "recuperar" ? (
          <RecuperarContrasena correoInicial={correo} onIngresar={onIngresar} onVolver={() => setModo("ingresar")} />
        ) : (
        <form className="login-form" onSubmit={enviar} noValidate>
          <SenalP />
          <h1 className="display-2">Ingresar a Parkway</h1>
          <p className="login-sub">Para operadores, administradores y clientes registrados de Parkway.</p>

          {mensaje && <p className="alerta alerta-error" role="alert">{mensaje}</p>}

          <label className="campo">
            <span className="campo-rotulo">Correo</span>
            <input type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)}
              aria-invalid={!!errores.correo} aria-describedby="err-correo" />
            {errores.correo && <span className="campo-error" id="err-correo">{errores.correo}</span>}
          </label>

          <label className="campo">
            <span className="campo-rotulo">Contraseña</span>
            <input type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)}
              aria-invalid={!!errores.contrasena} aria-describedby="err-contrasena" />
            {errores.contrasena && <span className="campo-error" id="err-contrasena">{errores.contrasena}</span>}
          </label>

          {recuperable && (
            <p className="login-olvido">
              <button type="button" className="enlace" onClick={() => setModo("recuperar")}>¿Olvidaste tu contraseña?</button>
            </p>
          )}

          <button className="boton boton-primario boton-ancho" disabled={enviando}>
            {enviando ? "Ingresando..." : "Ingresar"}
          </button>

          <IngresoGoogle onIngresar={onIngresar} />

          <p className="login-alterno">
            ¿No tienes cuenta?{" "}
            <button type="button" className="enlace" onClick={() => setModo("crear")}>Crea una para reservar</button>
          </p>

          <details className="cuentas-prueba">
            <summary>Cuentas de prueba</summary>
            <ul>
              {CUENTAS_PRUEBA.map((c) => (
                <li key={c.correo}>
                  <button type="button" className="enlace" onClick={() => { setCorreo(c.correo); setContrasena(c.contrasena); }}>
                    {c.rol}
                  </button>
                  <span>{c.correo}</span>
                </li>
              ))}
            </ul>
          </details>
        </form>
        )}
      </main>
    </div>
  );
}

/** Creación de cuenta de cliente: datos, código enviado al correo e inicio de sesión. */
function CrearCuenta({ onCreada, onIngresar }: { onCreada: (u: Usuario) => void; onIngresar: () => void }) {
  const [f, setF] = useState({ nombre: "", documento: "", correo: "", telefono: "", contrasena: "", confirmar: "" });
  // Ley 1581 de 2012: autorización expresa (obligatoria) y comunicaciones (opcional).
  const [acepta, setAcepta] = useState(false);
  const [comunicaciones, setComunicaciones] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [solicitud, setSolicitud] = useState<SolicitudRegistro | null>(null);
  const [codigo, setCodigo] = useState("");
  const [espera, setEspera] = useState(0);
  const cambiar = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  function validar() {
    const err: Record<string, string> = {};
    if (f.nombre.trim().length < 3) err.nombre = "Escriba su nombre completo";
    if (!/^\d{5,12}$/.test(f.documento.replace(/[.\s]/g, ""))) err.documento = "Solo números, entre 5 y 12 dígitos";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim())) err.correo = "Correo inválido";
    if (f.telefono && !/^\+?\d{7,15}$/.test(f.telefono.replace(/[\s-]/g, ""))) err.telefono = "Teléfono inválido";
    if (f.contrasena.length < 8) err.contrasena = "Mínimo 8 caracteres";
    else if (!/\d/.test(f.contrasena) || !/[A-Za-z]/.test(f.contrasena)) err.contrasena = "Debe tener letras y números";
    if (f.confirmar !== f.contrasena) err.confirmar = "Las contraseñas no coinciden";
    if (!acepta) err.aceptaTratamiento = "Debe autorizar el tratamiento de sus datos para crear la cuenta";
    return err;
  }

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function ejecutar(accion: () => Promise<void>) {
    setErrores({});
    setMensaje(null);
    setEnviando(true);
    try {
      await accion();
    } catch (ex) {
      if (ex instanceof ApiError) {
        setErrores(ex.campos);
        setMensaje(ex.message);
      } else setMensaje("No se pudo crear la cuenta");
    } finally {
      setEnviando(false);
    }
  }

  /** Envía los datos. También sirve para pedir otro código. */
  const registrar = () =>
    ejecutar(async () => {
      const r = await api.registro({
        nombre: f.nombre,
        documento: f.documento,
        correo: f.correo,
        telefono: f.telefono || undefined,
        contrasena: f.contrasena,
        aceptaTratamiento: acepta,
        aceptaComunicaciones: comunicaciones,
      });
      if ("solicitud" in r) {
        setSolicitud(r);
        setCodigo("");
        setEspera(r.esperaSegundos);
        return;
      }
      sesion.guardar(r.token);
      onCreada(r.usuario);
    });

  function enviar(e: FormEvent) {
    e.preventDefault();
    const err = validar();
    setErrores(err);
    setMensaje(null);
    if (!Object.keys(err).length) registrar();
  }

  function confirmar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    if (!/^\d{6}$/.test(codigo)) return setErrores({ codigo: "El código tiene 6 dígitos" });
    ejecutar(async () => {
      const r = await api.confirmarRegistro(solicitud!.solicitud, codigo);
      sesion.guardar(r.token);
      onCreada(r.usuario);
    });
  }

  const campo = (k: keyof typeof f, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="campo">
      <span className="campo-rotulo">{rotulo}</span>
      <input value={f[k]} onChange={cambiar(k)} aria-invalid={!!errores[k]} {...props} />
      {errores[k] && <span className="campo-error">{errores[k]}</span>}
    </label>
  );

  if (solicitud) {
    return (
      <form className="login-form" onSubmit={confirmar} noValidate>
        <h1 className="display-2">Confirma tu correo</h1>
        <p className="login-sub" role="status">
          Enviamos un código de 6 dígitos a {solicitud.correo}. Vence en {solicitud.minutos} minutos. Revisa también el
          correo no deseado.
        </p>
        {mensaje && <p className="alerta alerta-error" role="alert">{mensaje}</p>}
        <label className="campo">
          <span className="campo-rotulo">Código</span>
          <input value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric"
            autoComplete="one-time-code" autoFocus aria-invalid={!!errores.codigo} aria-describedby="err-codigo" />
          {errores.codigo && <span className="campo-error" id="err-codigo">{errores.codigo}</span>}
        </label>
        <button className="boton boton-primario boton-ancho" disabled={enviando}>{enviando ? "Un momento..." : "Crear mi cuenta"}</button>
        <p className="login-alterno">
          {espera > 0 ? `Puedes pedir otro código en ${espera} s.` : (
            <button type="button" className="enlace" disabled={enviando} onClick={registrar}>Enviar otro código</button>
          )}
        </p>
        <p className="login-alterno">
          <button type="button" className="enlace" onClick={() => { setSolicitud(null); setErrores({}); setMensaje(null); }}>
            Corregir mis datos
          </button>
        </p>
      </form>
    );
  }

  return (
    <form className="login-form" onSubmit={enviar} noValidate>
      <h1 className="display-2">Crear cuenta</h1>
      <p className="login-sub">Registra tus vehículos, reserva un espacio antes de llegar y consulta lo que has pagado.</p>
      {mensaje && <p className="alerta alerta-error" role="alert">{mensaje}</p>}
      {campo("nombre", "Nombre completo", { autoComplete: "name" })}
      <div className="fila-campos">
        {campo("documento", "Documento", { inputMode: "numeric" })}
        {campo("telefono", "Teléfono (opcional)", { inputMode: "tel", autoComplete: "tel" })}
      </div>
      {campo("correo", "Correo", { type: "email", autoComplete: "email" })}
      <div className="fila-campos">
        {campo("contrasena", "Contraseña", { type: "password", autoComplete: "new-password" })}
        {campo("confirmar", "Repetir contraseña", { type: "password", autoComplete: "new-password" })}
      </div>
      <details className="aviso-privacidad">
        <summary>Aviso de privacidad</summary>
        <AvisoPrivacidad />
      </details>
      <label className="casilla">
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} aria-invalid={!!errores.aceptaTratamiento} />
        <span>Autorizo a Parkway a tratar mis datos personales para prestarme el servicio, según el aviso de privacidad (Ley 1581 de 2012).</span>
      </label>
      {errores.aceptaTratamiento && <span className="campo-error">{errores.aceptaTratamiento}</span>}
      <label className="casilla">
        <input type="checkbox" checked={comunicaciones} onChange={(e) => setComunicaciones(e.target.checked)} />
        <span>Quiero recibir información sobre sedes, tarifas y novedades (opcional).</span>
      </label>
      <button className="boton boton-primario boton-ancho" disabled={enviando}>
        {enviando ? "Creando cuenta..." : "Crear cuenta"}
      </button>
      <IngresoGoogle onIngresar={onCreada} texto="signup_with" />
      <p className="login-alterno">
        ¿Ya tienes cuenta?{" "}
        <button type="button" className="enlace" onClick={onIngresar}>Ingresa</button>
      </p>
    </form>
  );
}
