import { ReactNode, useEffect, useRef, useState } from "react";
import { PANTALLA_CELULAR, useConsultaCss } from "../lib/usePantalla";

/** Tarjetas que se muestran de una vez en el celular. */
const TANDA = 20;

/**
 * Recuadro de una tabla. En el celular cada fila se vuelve una tarjeta con
 * el nombre de la columna sobre cada dato (styles.css usa data-rotulo), para
 * no tener que deslizar hacia los lados. Las tablas de cifras que se comparan
 * por columna y las de edición siguen como tabla: `tarjetas={false}`.
 */
export function Tabla({ children, tarjetas = true, className = "" }: { children: ReactNode; tarjetas?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const celular = useConsultaCss(PANTALLA_CELULAR);
  const [limite, setLimite] = useState(TANDA);
  const [filas, setFilas] = useState(0);
  // Después de cada cambio, copia los encabezados a las celdas.
  useEffect(() => {
    const t = tarjetas ? ref.current?.querySelector("table") : null;
    if (!t) return;
    const titulos = [...t.querySelectorAll("thead th")].map((h) => (h.querySelector(".visualmente-oculto") ? "" : h.textContent ?? ""));
    const lista = t.querySelectorAll<HTMLTableRowElement>("tbody tr");
    lista.forEach((f, n) => {
      f.hidden = celular && n >= limite;
      [...f.cells].forEach((c, i) => {
        if (c.dataset.rotulo !== titulos[i]) c.dataset.rotulo = titulos[i] ?? "";
      });
    });
    setFilas(lista.length);
  });
  const faltan = celular && tarjetas ? filas - limite : 0;
  return (
    <div ref={ref} className={`tabla-contenedor ${tarjetas ? "en-tarjetas" : ""} ${className}`} tabIndex={0}>
      {children}
      {faltan > 0 && (
        <button type="button" className="boton boton-secundario boton-ancho tabla-mas" onClick={() => setLimite((n) => n + TANDA)}>
          Mostrar más ({faltan})
        </button>
      )}
    </div>
  );
}
