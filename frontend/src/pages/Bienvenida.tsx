import type { Usuario } from "../lib/api";
import { BotonAccesibilidad, BotonTema } from "../components/Apariencia";
import { IngresoGoogle } from "../components/IngresoGoogle";
import { SenalP } from "../components/SenalP";

/**
 * Primera pantalla de la app de Android. La portada pública es solo de la web:
 * aquí el cliente encuentra la marca y las formas de entrar, sin deslizar.
 */
export function Bienvenida({ onIngresar, onCorreo, onCrear }: { onIngresar: (u: Usuario) => void; onCorreo: () => void; onCrear: () => void }) {
  return (
    <main className="bienvenida">
      <div className="controles bienvenida-controles">
        <BotonAccesibilidad />
        <BotonTema />
      </div>
      <div className="bienvenida-marca">
        <SenalP />
        <h1 className="display-2">Parkway</h1>
        <p>Parquea sin dar vueltas.</p>
      </div>
      <div className="bienvenida-acciones">
        <button className="boton boton-primario boton-ancho" onClick={onCrear}>Crear cuenta</button>
        <button className="boton boton-secundario boton-ancho" onClick={onCorreo}>Ingresar</button>
        {/* Google aparece cuando responde el servidor: su espacio queda
            reservado para que los otros botones no se muevan bajo el dedo. */}
        <div className="bienvenida-google">
          <IngresoGoogle onIngresar={onIngresar} />
        </div>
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
