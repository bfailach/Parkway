import { ReactNode, useState } from "react";
import { PANTALLA_CELULAR, useConsultaCss } from "../lib/usePantalla";

/** En el celular los filtros se abren con un botón, para que los datos queden a la vista. */
export function FiltrosPlegables({ children }: { children: ReactNode }) {
  const celular = useConsultaCss(PANTALLA_CELULAR);
  const [abierto, setAbierto] = useState(false);
  if (!celular) return <>{children}</>;
  return (
    <div className="filtros-plegables">
      <button type="button" className="boton boton-secundario" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <svg className="nav-icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M7 12h10M10 17h4" />
        </svg>
        {abierto ? "Ocultar filtros" : "Filtros"}
      </button>
      <div hidden={!abierto}>{children}</div>
    </div>
  );
}
