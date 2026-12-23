import type { ResumenTipo } from "../lib/api";
import { pluralTipo } from "../lib/formato";
import { Odometro } from "./Odometro";

/** Cupos libres de un tipo de vehículo. Con `onElegir` es un botón que lo resalta en el plano. */
/** `simple`: para el cliente, solo el número y el tipo. */
export function Cupo({ t, activo = false, onElegir, simple = false }: { t: ResumenTipo; activo?: boolean; onElegir?: () => void; simple?: boolean }) {
  const util = t.total - t.fuera_de_servicio;
  const pct = util ? Math.round((t.ocupados / util) * 100) : 0;
  // La barra cuenta también lo reservado: lo que queda de color es lo que está libre.
  const usado = util ? 1 - t.libres / util : 1;
  const nivel = t.libres === 0 ? "lleno" : pct >= 80 ? "alto" : "normal";
  const clase = `cupo cupo-${nivel} ${activo ? "cupo-activo" : ""} ${simple ? "cupo-simple" : ""}`;
  const contenido = (
    <>
      <Odometro valor={t.libres} className="cupo-libres" />
      <span className="cupo-tipo">{pluralTipo(t.tipo)}</span>
      {simple ? <span className="cupo-detalle">{t.libres === 1 ? "libre" : "libres"}</span> : <>
      <span className="cupo-detalle">
        {t.libres === 1 ? "libre" : "libres"} de {util}
        {t.reservados > 0 && <span className="cupo-reservados">, {t.reservados} {t.reservados === 1 ? "reservado" : "reservados"}</span>}
      </span>
      <span className="cupo-barra" role="img" aria-label={`${pct} % ocupado`}>
        <span style={{ transform: `scaleX(${usado})` }} />
      </span></>}
    </>
  );
  if (!onElegir) return <div className={clase}>{contenido}</div>;
  return (
    <button className={clase} aria-pressed={activo} onClick={onElegir} title={activo ? "Mostrar todos los tipos" : `Resaltar ${pluralTipo(t.tipo).toLowerCase()} libres en el plano`}>
      {contenido}
    </button>
  );
}
