import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { api } from "../lib/api";
import { movimientoReducido, useApariencia } from "../lib/apariencia";
import { pantallaDeInicioLista } from "../lib/nativo";
import { useConsulta } from "../lib/useConsulta";

/**
 * Señal de la bienvenida de Android: una hoja azul con la P que se desdobla al
 * abrir la app y cuya esquina se puede levantar con el dedo o con un toque.
 *
 * El doblez se calcula con una sola regla: la línea por donde se dobla el papel
 * es la mediatriz entre la esquina original y el punto donde está la punta. De
 * ahí salen el recorte de la hoja, el reverso y sus sombras. Todo se pinta
 * directo en el DOM, sin pasar por React, y solo mientras algo se mueve.
 */
interface Punto { x: number; y: number }
type Esquina = [number, number];

/** Medidas del dibujo original; la hoja lo escala según el espacio que tenga. */
const ANCHO = 390;
const ALTO = 608;
const APERTURA_MS = 1250;
const AVISO_MS = 9000;
/** Hasta dónde se dobla, medido desde la esquina en unidades del dibujo. */
const REPOSO = 80;
const ABIERTA = 332;

// La apertura se ve una vez por arranque: al volver del ingreso no se repite.
let yaSeDesdoblo = false;
export const aperturaPendiente = () => !yaSeDesdoblo && !movimientoReducido();

const n = (v: number) => v.toFixed(1);

class Doblez {
  private w = ANCHO;
  private h = ALTO;
  private k = 1;
  private punta = { x: 0, y: 0, vx: 0, vy: 0 };
  private abierta = false;
  private apertura: { t0: number } | null = null;
  private arrastre: { dx: number; dy: number; inicio: Punto; meta: Punto } | null = null;
  private movio = false;
  private cuadroId = 0;
  private antes = 0;
  private reloj = 0;
  private seguro = 0;
  private medidor: ResizeObserver;

  constructor(private zona: HTMLElement) {
    this.medidor = new ResizeObserver(() => this.medir());
    this.medir();
    if (yaSeDesdoblo || movimientoReducido()) this.terminar();
    else this.desdoblar();
    yaSeDesdoblo = true;
    this.medidor.observe(zona);
    // De vez en cuando la esquina se levanta un poco: invita a halarla.
    this.reloj = window.setInterval(() => {
      if (document.hidden || this.apertura || this.arrastre || this.abierta || movimientoReducido()) return;
      this.punta.vx -= 210 * this.k;
      this.punta.vy += 210 * this.k;
      this.andar();
    }, AVISO_MS);
  }

  destruir() {
    this.apertura = null;
    cancelAnimationFrame(this.cuadroId);
    clearInterval(this.reloj);
    clearTimeout(this.seguro);
    this.medidor.disconnect();
  }

  private parte<T extends Element>(nombre: string) {
    return this.zona.querySelector(`[data-parte="${nombre}"]`) as unknown as T;
  }

  private medir() {
    const w = this.zona.clientWidth, h = this.zona.clientHeight;
    if (!w || !h) return; // oculta mientras se autoriza una cuenta nueva
    this.w = w;
    this.h = h;
    // Que la P y el título quepan completos; en tabletas no crecen sin límite.
    this.k = Math.min(w / ANCHO, h / ALTO, 1.7);
    this.zona.style.setProperty("--k", String(this.k));
    if (!this.apertura && !this.arrastre) {
      cancelAnimationFrame(this.cuadroId);
      this.cuadroId = 0;
      Object.assign(this.punta, this.meta(), { vx: 0, vy: 0 });
      this.pintar();
    }
  }

  private meta(): Punto {
    const d = (this.abierta ? ABIERTA : REPOSO) * this.k;
    return { x: this.w - d, y: d };
  }

  private inicio(): Punto {
    return { x: -this.w * 1.03, y: this.h * 1.66 };
  }

  private desdoblar() {
    this.apertura = { t0: 0 };
    Object.assign(this.punta, this.inicio());
    this.pintar();
    pantallaDeInicioLista.then(() => this.apertura && this.andar());
    // Si el teléfono no dibuja cuadros, la señal igual queda completa.
    this.seguro = window.setTimeout(() => this.apertura && this.terminar(), 4500);
  }

  /** Deja la señal en su sitio, sin movimiento. */
  terminar() {
    cancelAnimationFrame(this.cuadroId);
    this.cuadroId = 0;
    this.apertura = null;
    this.arrastre = null;
    Object.assign(this.punta, this.meta(), { vx: 0, vy: 0 });
    this.pintar();
  }

  private andar() {
    if (this.cuadroId) return;
    this.antes = 0;
    this.cuadroId = requestAnimationFrame(this.cuadro);
  }

  private cuadro = (ahora: number) => {
    const dt = this.antes ? Math.min(0.032, (ahora - this.antes) / 1000) : 0.016;
    this.antes = ahora;
    const p = this.punta;
    const meta = this.arrastre?.meta ?? this.meta();
    if (this.apertura) {
      this.apertura.t0 ||= ahora;
      const t = Math.min(1, (ahora - this.apertura.t0) / APERTURA_MS);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const a = this.inicio();
      p.x = a.x + (meta.x - a.x) * e;
      p.y = a.y + (meta.y - a.y) * e;
      if (t === 1) {
        this.apertura = null;
        p.vx = 260 * this.k; // el papel se pasa un poco y vuelve
        p.vy = -260 * this.k;
      }
    } else {
      // Resorte: firme bajo el dedo, suelto al dejarlo.
      const [fuerza, freno] = this.arrastre ? [900, 54] : [150, 13];
      for (let i = 0; i < 2; i++) {
        p.vx += ((fuerza * (meta.x - p.x) - freno * p.vx) * dt) / 2;
        p.vy += ((fuerza * (meta.y - p.y) - freno * p.vy) * dt) / 2;
        p.x += (p.vx * dt) / 2;
        p.y += (p.vy * dt) / 2;
      }
    }
    const quieta = !this.apertura && !this.arrastre && Math.abs(p.x - meta.x) + Math.abs(p.y - meta.y) + Math.abs(p.vx) + Math.abs(p.vy) < 0.6;
    if (quieta) Object.assign(p, meta, { vx: 0, vy: 0 });
    this.pintar();
    this.cuadroId = quieta ? 0 : requestAnimationFrame(this.cuadro);
  };

  private pintar() {
    const { w, h, k } = this;
    const qx = Math.min(w - 6, this.punta.x), qy = Math.max(6, this.punta.y);
    const largo = Math.hypot(qx - w, qy);
    const ux = (qx - w) / largo, uy = qy / largo;
    const mx = (w + qx) / 2, my = qy / 2;
    const lado = ([x, y]: Esquina) => (x - mx) * ux + (y - my) * uy;
    const hoja: Esquina[] = [[0, 0], [w, 0], [w, h], [0, h]];
    const recortar = (signo: 1 | -1) =>
      hoja.flatMap((a, i): Esquina[] => {
        const b = hoja[(i + 1) % 4], da = lado(a) * signo, db = lado(b) * signo;
        const t = da / (da - db);
        return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Esquina] : [])];
      });

    const queda = recortar(1);
    this.parte<HTMLElement>("hoja").style.clipPath =
      queda.length > 2 ? `polygon(${queda.map(([x, y]) => `${n(x)}px ${n(y)}px`).join(",")})` : "polygon(0 0, 0 0, 0 0)";

    const vuelta = recortar(-1).map((p) => [p[0] - 2 * lado(p) * ux, p[1] - 2 * lado(p) * uy]);
    const d = vuelta.length > 2 ? `M${vuelta.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z` : "M0 0";
    const alto = Math.min(16, largo / 14);
    this.parte("reverso").setAttribute("d", d);
    this.parte("reverso-sombra").setAttribute("d", d);
    this.parte("reverso-sombra").setAttribute("transform", `translate(${n(-alto / 2)} ${n(alto)})`);
    this.degradado("reverso-color", mx, my, qx, qy);
    const s = Math.min(70, largo * 0.35);
    this.degradado("fondo-sombra", mx, my, mx - ux * s, my - uy * s);

    // Lo de abajo aparece al levantar la esquina: cerrada, asomarían letras cortadas.
    const asoma = Math.min(1, Math.max(0, (largo / k - 150) / 100));
    this.parte<SVGElement>("debajo").style.opacity = asoma.toFixed(2);

    // La zona de agarre acompaña la punta doblada.
    const boton = this.parte<HTMLElement>("esquina"), lb = boton.offsetWidth;
    const bx = Math.max(0, Math.min(w - lb, (mx + qx) / 2 - lb * 0.46)), by = Math.max(0, Math.min(h - lb, (my + qy) / 2 - 60 * k));
    boton.style.transform = `translate(${n(bx)}px, ${n(by)}px)`;
  }

  private degradado(parte: string, x1: number, y1: number, x2: number, y2: number) {
    Object.entries({ x1, y1, x2, y2 }).forEach(([a, v]) => this.parte(parte).setAttribute(a, n(v)));
  }

  private punto(e: PointerEvent): Punto {
    const c = this.zona.getBoundingClientRect();
    return { x: e.clientX - c.left, y: e.clientY - c.top };
  }

  /** El papel no se rompe: la punta no se aleja más que el largo de cada borde. */
  private limitar({ x, y }: Punto): Punto {
    x = Math.min(this.w - 14, x);
    y = Math.max(14, y);
    const a = Math.hypot(x, y) / (this.w - 4);
    if (a > 1) { x /= a; y /= a; }
    const b = Math.hypot(x - this.w, y - this.h) / (this.h - 4);
    if (b > 1) { x = this.w + (x - this.w) / b; y = this.h + (y - this.h) / b; }
    return { x, y };
  }

  agarrar(e: PointerEvent<HTMLElement>) {
    if (this.apertura || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = this.punto(e);
    this.movio = false;
    this.arrastre = { dx: this.punta.x - p.x, dy: this.punta.y - p.y, inicio: p, meta: { x: this.punta.x, y: this.punta.y } };
    this.andar();
  }

  halar(e: PointerEvent) {
    const a = this.arrastre;
    if (!a) return;
    const p = this.punto(e);
    if (Math.hypot(p.x - a.inicio.x, p.y - a.inicio.y) > 6) this.movio = true;
    a.meta = this.limitar({ x: p.x + a.dx, y: p.y + a.dy });
  }

  soltar() {
    if (!this.arrastre) return;
    this.arrastre = null;
    if (this.movio) this.poner(Math.hypot(this.punta.x - this.w, this.punta.y) > 240 * this.k);
    else this.andar();
  }

  alternar() {
    // El navegador también envía un clic al terminar de arrastrar.
    if (this.movio) this.movio = false;
    else if (!this.apertura) this.poner(!this.abierta);
  }

  /** Con el teclado no hay arrastre previo que descartar. */
  olvidarArrastre() {
    this.movio = false;
  }

  private poner(abierta: boolean) {
    this.abierta = abierta;
    const b = this.parte("esquina");
    b.setAttribute("aria-expanded", String(abierta));
    b.setAttribute("aria-label", abierta ? "Bajar la esquina de la señal" : "Levantar la esquina de la señal");
    if (movimientoReducido()) this.terminar();
    else this.andar();
  }
}

export function SenalDoblada() {
  const zona = useRef<HTMLDivElement>(null);
  const doblez = useRef<Doblez | null>(null);
  const { movimiento } = useApariencia();

  useEffect(() => {
    const d = new Doblez(zona.current!);
    doblez.current = d;
    return () => d.destruir();
  }, []);

  useEffect(() => {
    if (movimientoReducido()) doblez.current?.terminar();
  }, [movimiento]);

  return (
    <div ref={zona} className="senal-doblada">
      <svg className="senal-capa" aria-hidden="true">
        <defs>
          <linearGradient id="senal-fondo-sombra" data-parte="fondo-sombra" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopOpacity="0.6" />
            <stop offset="1" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <CuposBajoLaSenal />
      <svg className="senal-capa" aria-hidden="true">
        <rect width="100%" height="100%" fill="url(#senal-fondo-sombra)" />
      </svg>

      <div className="senal-hoja" data-parte="hoja">
        <PlanoSenal />
        <svg className="senal-letra" viewBox={`0 0 ${ANCHO} ${ALTO}`} aria-hidden="true">
          {/* La P sigue más allá del dibujo: el borde de la hoja la recorta. */}
          <path d="M62 2400V106H178A99 99 0 0 1 178 304H62" fill="none" stroke="#fff" strokeWidth="76" />
        </svg>
        <h1>Parquea<br />sin dar<br />vueltas</h1>
      </div>

      <svg className="senal-capa" aria-hidden="true">
        <defs>
          <linearGradient id="senal-reverso-color" data-parte="reverso-color" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#164a8a" />
            <stop offset="0.4" stopColor="#123e75" />
          </linearGradient>
          <filter id="senal-borroso" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" /></filter>
        </defs>
        <path data-parte="reverso-sombra" fill="#061a36" fillOpacity="0.45" filter="url(#senal-borroso)" />
        <path data-parte="reverso" fill="url(#senal-reverso-color)" />
      </svg>
      <button
        type="button"
        className="senal-esquina"
        data-parte="esquina"
        aria-label="Levantar la esquina de la señal"
        aria-expanded="false"
        onPointerDown={(e) => doblez.current?.agarrar(e)}
        onPointerMove={(e) => doblez.current?.halar(e)}
        onPointerUp={() => doblez.current?.soltar()}
        onPointerCancel={() => doblez.current?.soltar()}
        onKeyDown={(_: KeyboardEvent) => doblez.current?.olvidarArrastre()}
        onClick={() => doblez.current?.alternar()}
      />
    </div>
  );
}

/* ---------- Debajo de la hoja ---------- */

/** Cupos libres de las sedes abiertas en este momento, sumados. */
async function cuposAbiertos() {
  const abiertas = (await api.parqueaderos()).filter((p) => p.abierto);
  const resumenes = await Promise.all(abiertas.map((p) => api.resumen(p.id_parqueadero)));
  return { sedes: abiertas.length, libres: resumenes.reduce((n, r) => n + r.totales.libres, 0) };
}

/**
 * Lo que aparece al levantar la esquina: los cupos libres reales. Si la
 * consulta falla no se deja el último número, que ya podría ser falso: un
 * aviso ocupa su lugar, igual que cuando todo está cerrado.
 */
function CuposBajoLaSenal() {
  const { datos, error } = useConsulta(cuposAbiertos, [], 30_000);
  const cupos = !error && datos?.sedes ? datos : null;
  const aviso = error ? "Cupos no disponibles" : datos ? "Sedes cerradas ahora" : "Consultando cupos...";
  const sedes = cupos?.sedes === 1 ? "en 1 sede" : `en ${cupos?.sedes} sedes`;
  const largo = String(cupos?.libres ?? "").length > 2;
  return (
    <>
      <svg className="senal-debajo" viewBox="0 0 332 608" aria-hidden="true">
        <g data-parte="debajo" textAnchor="end">
          {cupos ? (
            <>
              <text x="308" y="44" fontSize="20">Libres ahora</text>
              <text x="308" y={largo ? 130 : 158} fontSize={largo ? 84 : 126} className={`senal-cifra${cupos.libres ? "" : " senal-cifra-cero"}`}>{cupos.libres}</text>
              <text x="308" y={largo ? 158 : 188} fontSize="18" className="senal-sedes">{sedes}</text>
            </>
          ) : (
            <text x="308" y="44" fontSize="20" className="senal-aviso">{aviso}</text>
          )}
        </g>
      </svg>
      <p className="visualmente-oculto">{cupos ? `${cupos.libres} cupos libres ahora ${sedes}` : aviso}</p>
    </>
  );
}

/* ---------- Plano del fondo ---------- */

const COLUMNAS = [0, 1, 2, 3, 4, 5, 6, 7];
/** Filas del plano: línea que separa dos hileras espalda con espalda. */
const HILERAS = [120, 452];
const CARRO =
  "M-18-34C-16-44-9-46 0-46S16-44 18-34L21-6 20 36C18 44 13 46 0 46S-18 44-20 36L-21-6Z" +
  "M-17-14C-8-20 8-20 17-14L14-2C6-5-6-5-14-2ZM-15 34C-7 37 7 37 15 34L14 25H-14ZM-21-9-26-6M21-9 26-6";

/**
 * Plano de un parqueadero visto desde arriba, en líneas tenues. Es una baldosa
 * de 528 × 664 que se repite; styles.css la desplaza exactamente una baldosa
 * por ciclo, así que el movimiento no tiene saltos.
 */
function PlanoSenal() {
  return (
    <svg className="senal-plano" aria-hidden="true">
      <defs>
        <pattern id="senal-plano" width="528" height="664" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
            <path
              strokeWidth="2"
              strokeOpacity="0.13"
              d={HILERAS.map((y) => `M0 ${y}H528${[...COLUMNAS, 8].map((c) => `M${c * 66} ${y - 120}V${y + 120}`).join("")}`).join("")}
            />
            <path strokeWidth="3" strokeOpacity="0.13" d={HILERAS.flatMap((y) => [58, 234, 410].map((x) => `M${x} ${y + 166}h60m-14-12 14 12-14 12`)).join("")} />
            <g strokeWidth="1.5" strokeOpacity="0.2">
              {HILERAS.flatMap((y, h) =>
                [-1, 1].flatMap((lado) =>
                  COLUMNAS.filter((c) => ![0, 3].includes((c * 3 + h * 5 + (lado > 0 ? 4 : 0)) % 8)).map((c) => (
                    <path key={`${h}${lado}${c}`} d={CARRO} transform={`translate(${c * 66 + 33} ${y + lado * 60})${(c + h) % 4 === 0 !== lado < 0 ? " rotate(180)" : ""}`} />
                  ))
                )
              )}
            </g>
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#senal-plano)" />
    </svg>
  );
}
