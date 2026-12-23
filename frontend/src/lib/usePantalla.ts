import { useEffect, useState } from "react";

/** true mientras la pantalla cumpla la consulta CSS. */
export function useConsultaCss(consulta: string) {
  const [v, setV] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const f = () => setV(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [consulta]);
  return v;
}

/** Desde este ancho el menú va a la izquierda; por debajo, abajo como en una app. */
export const PANTALLA_CON_MENU = "(min-width: 1000px)";

/**
 * Pantalla donde cada sección del panel cabe completa, sin desplazar la
 * página (ajuste.css usa la misma medida).
 */
export const PANTALLA_AMPLIA = "(min-width: 1000px) and (min-height: 600px)";

/** Celular: tablas en tarjetas, filtros plegados y ventanas desde abajo. */
export const PANTALLA_CELULAR = "(max-width: 560px)";
