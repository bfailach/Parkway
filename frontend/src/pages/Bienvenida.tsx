import { useEffect, useState } from "react";
import type { Usuario } from "../lib/api";
import { BotonAccesibilidad } from "../components/Apariencia";
import { IngresoGoogle } from "../components/IngresoGoogle";
import { aperturaPendiente, SenalDoblada } from "../components/SenalDoblada";
import { SenalP } from "../components/SenalP";
import { pantallaDeInicioLista } from "../lib/nativo";

/**
 * Primera pantalla de la app de Android. La portada pública es solo de la web:
 * aquí el cliente encuentra la señal de Parkway y las formas de entrar.
 */
export function Bienvenida({ onIngresar, onCorreo, onCrear }: { onIngresar: (u: Usuario) => void; onCorreo: () => void; onCrear: () => void }) {
  // Los botones suben con la señal, solo la primera vez.
  const [apertura, setApertura] = useState<"" | "espera" | "sube">(() => (aperturaPendiente() ? "espera" : ""));
  useEffect(() => {
    if (!apertura) return;
    let t = 0, vivo = true;
    pantallaDeInicioLista.then(() => {
      if (!vivo) return;
      setApertura("sube");
      t = window.setTimeout(() => setApertura(""), 2000);
    });
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className={`bienvenida bienvenida-inicio${apertura ? ` bienvenida-apertura bienvenida-${apertura}` : ""}`}>
      <div className="bienvenida-barra">
        <span className="marca">Parkway</span>
        <BotonAccesibilidad />
      </div>
      <SenalDoblada />
      <div className="bienvenida-acciones">
        <button className="boton boton-ancho boton-amarillo" onClick={onCrear}>Crear cuenta</button>
        <button className="boton boton-secundario boton-ancho" onClick={onCorreo}>Ingresar</button>
        <IngresoGoogle onIngresar={onIngresar} compacto />
      </div>
    </main>
  );
}

/**
 * Mientras se comprueba la sesión guardada al abrir la app. El logo queda
 * donde lo dejó la pantalla de inicio de Android; el texto solo aparece si
 * la comprobación tarda.
 */
export function Abriendo() {
  return (
    <main className="bienvenida" aria-busy="true">
      <h1 className="visualmente-oculto">Parkway</h1>
      <div className="abriendo">
        <SenalP />
        <p role="status">Abriendo tu cuenta...</p>
      </div>
    </main>
  );
}
