import { lazy, Suspense, useMemo, useRef } from "react";
import type { Usuario } from "../lib/api";
import { BotonAccesibilidad } from "../components/Apariencia";
import { IngresoGoogle } from "../components/IngresoGoogle";
import { SenalP } from "../components/SenalP";
import { MAQUETA_FONDO } from "../lib/maquetaFondo";
import { crearControl, soportaWebGL } from "../three/control";

const Escena = lazy(() => import("../three/Escena"));

/**
 * Primera pantalla de la app de Android. La portada pública es solo de la web:
 * aquí el cliente encuentra la marca y las formas de entrar, sin deslizar. De
 * fondo, muy tenue, gira despacio la misma maqueta 3D de la web.
 */
export function Bienvenida({ onIngresar, onCorreo, onCrear }: { onIngresar: (u: Usuario) => void; onCorreo: () => void; onCrear: () => void }) {
  const control = useRef(crearControl("giro"));
  const webgl = useMemo(soportaWebGL, []);
  return (
    <main className="bienvenida">
      {webgl && (
        <Suspense fallback={null}>
          <Escena className="bienvenida-maqueta" espacios={MAQUETA_FONDO} control={control} />
        </Suspense>
      )}
      <div className="controles bienvenida-controles">
        <BotonAccesibilidad />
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
