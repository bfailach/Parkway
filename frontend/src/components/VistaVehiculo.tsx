import { KeyboardEvent, ReactNode, useEffect, useRef, useState } from "react";
import type { Escaparate } from "../three/escaparate";
import { colorDeNombre } from "../three/colores";
import { colorVehiculo } from "../three/layout";
import { movimientoReducido, useApariencia } from "../lib/apariencia";
import { nombreTipo } from "../lib/formato";
import { anotarError } from "../lib/diagnostico";

interface Props {
  tipo: string;
  marca?: string | null;
  color?: string | null;
  placa?: string | null;
  /** Sin espacio, el vehículo se ve solo: está fuera del parqueadero. */
  espacio?: string | null;
  /** Para darle un color estable al vehículo que no tiene color registrado. */
  semilla: number;
  tiempo?: string | null;
  valor?: string | null;
  /** Píxeles que tapa una ficha a la derecha: el vehículo se corre hacia la izquierda. */
  margenDerecho?: number;
  oculta?: boolean;
  className?: string;
  /** Si el navegador no puede dibujarla. */
  alFallar?: () => void;
  children?: ReactNode;
}

/**
 * Vista de cerca de un vehículo en su espacio, con el tiempo y el valor
 * unidos a la carrocería por una línea. Se gira arrastrando o con las
 * flechas del teclado. La escena (three/escaparate.ts) se descarga cuando la
 * vista aparece en la pantalla.
 */
export function VistaVehiculo({ tipo, marca, color, placa, espacio, semilla, tiempo, valor, margenDerecho = 0, oculta = false, className = "", alFallar, children }: Props) {
  const lienzo = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const etTiempo = useRef<HTMLDivElement>(null);
  const etValor = useRef<HTMLDivElement>(null);
  const [escena, setEscena] = useState<Escaparate | null>(null);
  const [dibujada, setDibujada] = useState(false);
  const [intento, setIntento] = useState(0);
  const { tema, movimiento } = useApariencia();
  const fallar = useRef(alFallar);
  fallar.current = alFallar;

  // Crea la escena la primera vez que la vista se ve.
  useEffect(() => {
    const el = lienzo.current;
    if (!el) return;
    let vivo = true;
    let e: Escaparate | null = null;
    const iniciar = async () => {
      try {
        const [{ Escaparate }] = await Promise.all([
          import("../three/escaparate"),
          Promise.race([document.fonts.load('900 40px "Big Shoulders Display"'), new Promise((r) => setTimeout(r, 1500))]),
        ]);
        if (!vivo) return;
        e = new Escaparate(el, {
          reducido: movimientoReducido(),
          alMover: (techo, frente) => {
            const ancho = el.clientWidth;
            const a = techo.x <= frente.x ? { r: etTiempo, p: techo } : { r: etValor, p: frente };
            const b = techo.x <= frente.x ? { r: etValor, p: frente } : { r: etTiempo, p: techo };
            const anchoA = a.r.current?.offsetWidth ?? 0;
            const anchoB = b.r.current?.offsetWidth ?? 0;
            const separacion = b.p.x - a.p.x;
            // Si las líneas se acercan, la de la izquierda escribe hacia afuera;
            // la de la derecha también se voltea si no cabe en la pantalla.
            const aAtras = separacion < anchoA + 8 && a.p.x > anchoA;
            const bAtras = b.p.x + anchoB > ancho && separacion > (aAtras ? 0 : anchoA) + anchoB;
            ubicar(a.r.current, a.p, aAtras);
            ubicar(b.r.current, b.p, bAtras);
          },
          // El navegador apagó el contexto 3D: se crea otro, hasta tres veces.
          alPerder: () => {
            if (!vivo) return;
            anotarError("vista del vehículo", "el navegador apagó el contexto WebGL");
            if (intento < 3) setTimeout(() => vivo && setIntento((n) => n + 1), 400);
            else fallar.current?.();
          },
        });
        setEscena(e);
      } catch (x) {
        anotarError("vista del vehículo", x);
        if (vivo) fallar.current?.();
      }
    };
    const o = new IntersectionObserver(
      ([v]) => {
        if (!v.isIntersecting) return;
        o.disconnect();
        iniciar();
      },
      { rootMargin: "200px" }
    );
    o.observe(el);
    return () => {
      vivo = false;
      o.disconnect();
      e?.cerrar();
      setEscena(null);
      setDibujada(false);
    };
  }, [intento, movimiento]);

  const pintura = colorDeNombre(color) ?? colorVehiculo(semilla);
  useEffect(() => {
    if (!escena || oculta) return;
    escena.margen(margenDerecho);
    escena.poner({ tipo, marca, color: pintura, placa, espacio: espacio ?? "", claro: tema === "claro" });
    setDibujada(true);
  }, [escena, oculta, tipo, marca, pintura, placa, espacio, tema, margenDerecho]);

  function teclado(ev: KeyboardEvent) {
    if (ev.target !== ev.currentTarget || (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight")) return;
    ev.preventDefault();
    escena?.girar(ev.key === "ArrowLeft" ? 0.25 : -0.25);
  }

  const descripcion = [nombreTipo(tipo), color?.toLowerCase(), placa && `con placa ${placa}`].filter(Boolean).join(" ");
  return (
    <div ref={caja} className={`vista-vehiculo ${dibujada ? "vista-lista" : ""} ${className}`} hidden={oculta}>
      <div ref={lienzo} className="vista-lienzo" tabIndex={0} role="img" aria-label={`${descripcion}${espacio ? `, en el espacio ${espacio}` : ""}. Gíralo con las flechas izquierda y derecha.`} onKeyDown={teclado} />
      <div ref={etTiempo} className="vista-dato" hidden={!tiempo}>
        <i aria-hidden="true" />
        <span>Tiempo</span>
        <strong>{tiempo}</strong>
      </div>
      <div ref={etValor} className="vista-dato" hidden={!valor}>
        <i aria-hidden="true" />
        <span>Valor hasta ahora</span>
        <strong>{valor}</strong>
      </div>
      {children}
    </div>
  );
}

/** Pone la etiqueta sobre su punto del vehículo y estira la línea hasta él. */
function ubicar(el: HTMLDivElement | null, p: { x: number; y: number }, haciaAtras: boolean) {
  if (!el) return;
  el.style.transform = `translateX(${p.x.toFixed(1)}px)`;
  el.dataset.lado = haciaAtras ? "atras" : "adelante";
  (el.firstElementChild as HTMLElement).style.height = `${Math.max(0, p.y - el.offsetTop - 4).toFixed(1)}px`;
}
