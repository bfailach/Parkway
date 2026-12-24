import { useEffect, useState } from "react";
import type { Usuario } from "../lib/api";
import { BotonAccesibilidad } from "../components/Apariencia";
import { IngresoGoogle } from "../components/IngresoGoogle";
import { aperturaPendiente, SenalDoblada } from "../components/SenalDoblada";
import { SenalP } from "../components/SenalP";

/**
 * Primera pantalla de la app de Android. La portada pública es solo de la web:
 * aquí el cliente encuentra la señal de Parkway y las formas de entrar.
 */
export function Bienvenida({ onIngresar, onCorreo, onCrear }: { onIngresar: (u: Usuario) => void; onCorreo: () => void; onCrear: () => void }) {
  // Los botones suben con la señal, solo la primera vez.
  const [apertura, setApertura] = useState(aperturaPendiente);
  useEffect(() => {
    const t = window.setTimeout(() => setApertura(false), 2000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <main className={`bienvenida bienvenida-inicio${apertura ? " bienvenida-apertura" : ""}`}>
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

/** Mientras se comprueba la sesión guardada al abrir la app. */
export function Abriendo() {
  return (
    <main className="bienvenida" aria-busy="true">
      <div className="bienvenida-marca">
        <SenalP />
        <h1 className="display-2">Parkway</h1>
        <p role="status">Abriendo tu cuenta...</p>
      </div>
    </main>
  );
}
