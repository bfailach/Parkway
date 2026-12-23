import * as THREE from "three";

/**
 * Carrocerías de los carros, sin marca: sedán, compacto, camioneta y
 * pickup. Cada una se describe con unas pocas curvas (techo, cintura y
 * ancho a lo largo del carro) y de ahí salen la malla y la máscara de
 * vidrios, puertas y luces. No se descarga ningún modelo.
 *
 * Ejes: el frente mira hacia +z, x es el ancho, y la altura. En metros.
 */
export type TipoCarroceria = "sedan" | "compacto" | "camioneta" | "pickup";

/** Curva definida por pares [posición a lo largo del carro, valor]. */
type Curva = [number, number][];

export interface Forma {
  /** Altura del centro del techo y del capó. */
  techo: Curva;
  /** Altura de la cintura: la línea bajo las ventanas. */
  cintura: Curva;
  /** Media carrocería, vista desde arriba. */
  ancho: Curva;
  /** Medio techo. */
  anchoTecho: Curva;
  ejes: [number, number];
  radio: number;
  /** Cuánto se levanta del piso respecto al sedán. */
  alza: number;
  /** Altura media de la trompa y de la cola. */
  medio: [number, number];
  /** Altura a la que se dibujan las luces y el bómper, respecto al sedán. */
  luces: [number, number];
  /** Tramos de vidrio visto desde arriba: [adelante, atrás, medio ancho]. */
  vidrios: [number, number, number][];
  /** Ventanas laterales: [adelante, atrás]. */
  ventanas: [number, number];
  /** Bordes de las puertas: adelante, paral central y atrás. */
  puertas: [number, number, number];
  /** Cubierta negra del platón. */
  platon?: [number, number];
}

export const FORMAS: Record<TipoCarroceria, Forma> = {
  sedan: {
    techo: [[-2.28, 0.98], [-2.1, 1.04], [-1.75, 1.17], [-1.2, 1.375], [-0.6, 1.465], [0, 1.475], [0.45, 1.36], [1.12, 0.985], [1.5, 0.925], [1.95, 0.85], [2.26, 0.745]],
    cintura: [[-2.28, 0.965], [-1.8, 0.985], [-1, 0.965], [0, 0.935], [1, 0.9], [1.6, 0.85], [2, 0.79], [2.26, 0.71]],
    ancho: [[-2.28, 0.8], [-1.9, 0.9], [-1.42, 0.945], [-0.6, 0.915], [0.2, 0.908], [0.9, 0.915], [1.42, 0.945], [1.9, 0.9], [2.26, 0.8]],
    anchoTecho: [[-2.28, 0.6], [-1.7, 0.55], [-1, 0.56], [-0.2, 0.585], [0.5, 0.62], [1.12, 0.7], [1.6, 0.7], [2.26, 0.6]],
    ejes: [1.42, -1.42],
    radio: 0.364,
    alza: 0,
    medio: [0.47, 0.6],
    luces: [0, 0],
    vidrios: [[1.16, -1.83, 1.85]],
    ventanas: [0.93, -1.62],
    puertas: [0.98, -0.23, -1.32],
  },
  compacto: {
    techo: [[-1.95, 1.06], [-1.86, 1.2], [-1.62, 1.41], [-1.2, 1.5], [-0.6, 1.54], [0, 1.53], [0.42, 1.41], [1.0, 1.02], [1.35, 0.95], [1.7, 0.87], [1.93, 0.76]],
    cintura: [[-1.95, 1.0], [-1.6, 1.02], [-1, 1.0], [0, 0.965], [0.9, 0.93], [1.4, 0.88], [1.75, 0.81], [1.93, 0.725]],
    ancho: [[-1.95, 0.78], [-1.6, 0.865], [-1.22, 0.895], [-0.5, 0.87], [0.2, 0.865], [0.8, 0.87], [1.24, 0.895], [1.65, 0.85], [1.93, 0.75]],
    anchoTecho: [[-1.95, 0.6], [-1.5, 0.59], [-0.9, 0.59], [-0.2, 0.6], [0.4, 0.62], [1, 0.67], [1.4, 0.66], [1.93, 0.57]],
    ejes: [1.24, -1.24],
    radio: 0.34,
    alza: 0,
    medio: [0.48, 0.62],
    luces: [0.015, 0.03],
    vidrios: [[1.04, 0.3, 1.86], [0.2, -1.3, 1.7], [-1.62, -1.88, 1.7]],
    ventanas: [0.84, -1.6],
    puertas: [0.86, -0.3, -1.18],
  },
  camioneta: {
    techo: [[-2.18, 1.16], [-2.08, 1.32], [-1.84, 1.55], [-1.35, 1.65], [-0.6, 1.69], [0, 1.68], [0.45, 1.56], [1.1, 1.14], [1.5, 1.08], [1.9, 1.0], [2.16, 0.88]],
    cintura: [[-2.18, 1.1], [-1.7, 1.13], [-1, 1.12], [0, 1.09], [1, 1.05], [1.55, 1.0], [1.95, 0.93], [2.16, 0.84]],
    ancho: [[-2.18, 0.83], [-1.85, 0.925], [-1.38, 0.965], [-0.6, 0.935], [0.2, 0.93], [0.9, 0.935], [1.38, 0.965], [1.85, 0.92], [2.16, 0.82]],
    anchoTecho: [[-2.18, 0.66], [-1.7, 0.63], [-1, 0.63], [-0.2, 0.645], [0.5, 0.67], [1.1, 0.73], [1.6, 0.72], [2.16, 0.63]],
    ejes: [1.38, -1.38],
    radio: 0.392,
    alza: 0.1,
    medio: [0.58, 0.72],
    luces: [0.12, 0.13],
    vidrios: [[1.14, 0.34, 1.86], [0.24, -1.45, 1.7], [-1.82, -2.1, 1.7]],
    ventanas: [0.94, -1.86],
    puertas: [0.96, -0.26, -1.3],
  },
  pickup: {
    techo: [[-2.48, 1.12], [-2.3, 1.13], [-1.6, 1.13], [-1.0, 1.135], [-0.9, 1.2], [-0.76, 1.52], [-0.45, 1.71], [0.1, 1.74], [0.42, 1.66], [1.05, 1.2], [1.5, 1.14], [2.1, 1.06], [2.42, 0.94]],
    cintura: [[-2.48, 1.08], [-1.6, 1.1], [-0.8, 1.11], [0, 1.1], [1, 1.08], [1.7, 1.04], [2.2, 0.98], [2.42, 0.9]],
    ancho: [[-2.48, 0.88], [-2.1, 0.935], [-1.58, 0.965], [-0.6, 0.94], [0.3, 0.935], [1, 0.94], [1.6, 0.965], [2.1, 0.925], [2.42, 0.83]],
    anchoTecho: [[-2.48, 0.8], [-1.6, 0.8], [-1, 0.78], [-0.74, 0.66], [-0.2, 0.65], [0.4, 0.66], [1.05, 0.73], [1.6, 0.73], [2.42, 0.65]],
    ejes: [1.6, -1.58],
    radio: 0.412,
    alza: 0.16,
    medio: [0.63, 0.68],
    luces: [0.18, 0.1],
    vidrios: [[1.09, 0.4, 1.86], [-0.76, -0.88, 1.5]],
    ventanas: [0.88, -0.72],
    puertas: [0.92, 0.02, -0.82],
    platon: [-1.04, -2.42],
  },
};

/** Extremo delantero y trasero de la carrocería, con el redondeo. */
export const extremos = (f: Forma): [number, number] => [f.techo[f.techo.length - 1][0] + 0.112, f.techo[0][0] - 0.102];

/** Interpolación cúbica monótona (Fritsch-Carlson): no inventa ondas entre puntos. */
export function interpolar(puntos: Curva) {
  const n = puntos.length;
  const xs = puntos.map((p) => p[0]);
  const ys = puntos.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = ys.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = xs[i] - xs[i - 1];
    const b = xs[i + 1] - xs[i];
    return (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]);
  });
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** La máscara cubre de -LARGO/2 a LARGO/2 a lo largo del carro. */
export const LARGO_MASCARA = 5.6;
/** Puntos de control de cada sección: del centro del techo (0) al piso (9). */
const TRAMOS = 9;

/**
 * Malla de la carrocería: secciones transversales unidas de cola a trompa.
 * `uv` guarda la posición a lo largo del carro y sobre la sección, que es
 * donde se dibuja la máscara.
 */
export function mallaCarroceria(f: Forma, largo: number, alto: number) {
  const techo = interpolar(f.techo);
  const cintura = interpolar(f.cintura);
  const ancho = interpolar(f.ancho);
  const anchoTecho = interpolar(f.anchoTecho);
  const x0 = f.techo[0][0];
  const x1 = f.techo[f.techo.length - 1][0];
  // La sección se calcula fina y se reduce a los puntos de la malla.
  const FINO = 91;

  const seccion = (x: number) => {
    const t = techo(x);
    const c = cintura(x);
    const w = ancho(x);
    const r = anchoTecho(x);
    const d = Math.max(t - c, 0.02);
    const a = f.alza;
    const K: [number, number][] = [
      [0, t], [r * 0.55, t - 0.022 * Math.min(1, d / 0.2) - 0.004], [r, t - Math.min(0.1, d * 0.42)], [w * 0.9, c],
      [w, c - 0.13], [w * 0.985, 0.56 + a], [w * 0.995, 0.4 + a], [w * 0.95, 0.235 + a], [w * 0.8, 0.19 + a], [0, 0.19 + a],
    ];
    const fy = interpolar(K.map((p, i) => [i, p[0]]));
    const fz = interpolar(K.map((p, i) => [i, p[1]]));
    let ys = Array.from({ length: FINO }, (_, i) => fy((i / (FINO - 1)) * TRAMOS));
    let zs = Array.from({ length: FINO }, (_, i) => fz((i / (FINO - 1)) * TRAMOS));
    const suave = (v: number[]) => v.map((q, i) => (i === 0 || i === FINO - 1 ? q : 0.25 * v[i - 1] + 0.5 * q + 0.25 * v[i + 1]));
    for (let k = 0; k < 2; k++) {
      ys = suave(ys);
      zs = suave(zs);
    }
    const idx = Array.from({ length: alto }, (_, i) => (i / (alto - 1)) * (FINO - 1));
    const en = (v: number[], q: number) => {
      const i = Math.min(FINO - 2, Math.floor(q));
      return v[i] + (v[i + 1] - v[i]) * (q - i);
    };
    return { w, y: idx.map((q) => en(ys, q)), z: idx.map((q) => en(zs, q)) };
  };
  // Vista desde arriba, la trompa y la cola son curvas.
  const curvaPlanta = (x: number, y: number, w: number) => {
    const largoPunta = x > 0 ? x1 : -x0;
    const e = Math.min(1, Math.max(0, (Math.abs(x) - (largoPunta - 0.71)) / 0.72));
    return -Math.sign(x) * (x > 0 ? 0.3 : 0.2) * Math.pow(e, 1.6) * Math.pow(Math.abs(y) / w, 2.4);
  };

  interface Fila { x: number[]; y: number[]; z: number[] }
  const filas: Fila[] = [];
  for (let i = 0; i < largo; i++) {
    const x = x0 + ((x1 - x0) * i) / (largo - 1);
    const s = seccion(x);
    filas.push({ x: s.y.map((y) => x + curvaPlanta(x, y, s.w)), y: s.y, z: s.z });
  }
  const tapa = (lado: 1 | -1, radio: number, medio: number): Fila[] => {
    const xb = lado > 0 ? x1 : x0;
    const s = seccion(xb);
    const r: Fila[] = [];
    const vueltas = Math.max(3, Math.round(largo / 16));
    for (let i = 1; i <= vueltas; i++) {
      const a = (i / vueltas) * (Math.PI / 2);
      const c = 1 - Math.cos(a);
      const y = s.y.map((v) => v * (1 - 0.07 * c));
      const z = s.z.map((v) => (v > medio ? medio + Math.max(v - medio - radio * c, 0) : medio - Math.max(medio - v - radio * c, 0)));
      r.push({ x: y.map((v) => xb + lado * radio * Math.sin(a) + curvaPlanta(xb, v, s.w)), y, z });
    }
    const borde = r[r.length - 1];
    const cierres = Math.max(2, Math.round(largo / 22));
    for (let i = cierres - 1; i >= 0; i--) {
      const k = i / cierres;
      r.push({ x: borde.y.map((v) => xb + lado * (radio + 0.012 * (1 - k * k)) + curvaPlanta(xb, v, s.w)), y: borde.y, z: borde.z.map((v) => medio + (v - medio) * k) });
    }
    return r;
  };
  const todas = [...tapa(-1, 0.09, f.medio[1]).reverse(), ...filas, ...tapa(1, 0.1, f.medio[0])];

  // Cada fila es un anillo: lado izquierdo, centro del techo y lado derecho.
  const n = alto * 2 - 1;
  const pos = new Float32Array(todas.length * n * 3);
  const uv = new Float32Array(todas.length * n * 2);
  todas.forEach((fila, i) => {
    for (let j = 0; j < n; j++) {
      const k = Math.abs(j - (alto - 1));
      const v = i * n + j;
      pos[v * 3] = j < alto - 1 ? -fila.y[k] : fila.y[k];
      pos[v * 3 + 1] = fila.z[k];
      pos[v * 3 + 2] = fila.x[k];
      uv[v * 2] = fila.x[k] / LARGO_MASCARA + 0.5;
      uv[v * 2 + 1] = k / (alto - 1);
    }
  });
  const idx: number[] = [];
  for (let i = 0; i < todas.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Máscara de la carrocería, dibujada en un canvas. Rojo: vidrio. Verde:
 * negro (juntas, parales, tomas de aire). Azul: luz. La mitad de abajo es
 * la carrocería desplegada; la de arriba, la trompa y la cola de frente.
 */
export function mascaraCarroceria(f: Forma, tam: number) {
  const c = document.createElement("canvas");
  c.width = c.height = tam;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, tam, tam);
  g.globalCompositeOperation = "lighter";
  g.lineJoin = g.lineCap = "round";
  const px = tam / 2048;
  const X = (x: number) => (x / LARGO_MASCARA + 0.5) * tam;
  const T = (t: number) => tam - (t / TRAMOS) * (tam / 2);
  const VIDRIO = "#f00";
  const NEGRO = "#0f0";
  const LUZ = "#00f";

  // Vidrios de arriba
  g.fillStyle = VIDRIO;
  f.vidrios.forEach(([a, b, w]) => {
    const l = a - b;
    g.beginPath();
    g.moveTo(X(a), T(-0.1));
    g.bezierCurveTo(X(a - l * 0.01), T(w * 0.5), X(a - 0.05), T(w * 0.82), X(a - Math.min(0.14, l * 0.2)), T(w));
    g.lineTo(X(b + Math.min(0.38, l * 0.2)), T(w));
    g.bezierCurveTo(X(b + 0.06), T(w * 0.97), X(b + 0.01), T(w * 0.55), X(b), T(-0.1));
    g.closePath();
    g.fill();
  });
  // Ventanas laterales
  const [va, vb] = f.ventanas;
  g.beginPath();
  g.moveTo(X(va), T(2.84));
  g.bezierCurveTo(X(va - 0.33), T(2.4), X(va - 0.48), T(2.17), X(va - 0.83), T(2.16));
  g.lineTo(X(vb + 0.5), T(2.16));
  g.bezierCurveTo(X(vb + 0.26), T(2.2), X(vb + 0.07), T(2.5), X(vb), T(2.8));
  g.bezierCurveTo(X(vb + 0.02), T(2.93), X(vb + 0.2), T(2.93), X(vb + 0.3), T(2.93));
  g.lineTo(X(va - 0.13), T(2.93));
  g.closePath();
  g.fill();

  // Juntas de puertas y capó
  g.strokeStyle = NEGRO;
  g.fillStyle = NEGRO;
  g.lineWidth = 3 * px;
  const [p1, p2, p3] = f.puertas;
  g.beginPath();
  g.moveTo(X(p1), T(3));
  g.bezierCurveTo(X(p1 + 0.02), T(4.2), X(p1 - 0.12), T(5.6), X(p1 - 0.24), T(6.85));
  g.lineTo(X(p3 + 0.5), T(6.85));
  g.bezierCurveTo(X(p3 + 0.46), T(6), X(p3 + 0.04), T(4.6), X(p3), T(2.95));
  g.moveTo(X(p2), T(2.9));
  g.lineTo(X(p2), T(6.85));
  const capo = f.vidrios[0][0];
  const punta = f.techo[f.techo.length - 1][0];
  g.moveTo(X(capo + 0.01), T(2.4));
  g.lineTo(X(punta - 0.46), T(2.35));
  g.bezierCurveTo(X(punta - 0.24), T(2.3), X(punta - 0.1), T(1.5), X(punta - 0.06), T(0));
  g.stroke();
  // Paral central
  g.fillRect(X(p2 - 0.06), T(2.95), X(p2 + 0.06) - X(p2 - 0.06), T(2.12) - T(2.95));
  // Manijas
  g.lineWidth = 7 * px;
  g.beginPath();
  [p2 + 0.1, p3 + 0.2].forEach((x) => {
    g.moveTo(X(x), T(3.72));
    g.lineTo(X(x + 0.17), T(3.72));
  });
  g.stroke();
  if (f.platon) {
    g.beginPath();
    g.rect(X(f.platon[1]), T(1.9), X(f.platon[0]) - X(f.platon[1]), T(-0.1) - T(1.9));
    g.fill();
  }

  // Trompa (izquierda) y cola (derecha), vistas de frente
  const vista = (x0: number) => ({
    U: (x: number) => x0 + ((x + 1) / 2) * (tam / 2),
    V: (y: number) => tam / 2 - y * (tam / 2),
  });
  const poligono = (v: ReturnType<typeof vista>, p: [number, number][]) => {
    g.beginPath();
    p.forEach(([a, b], i) => (i ? g.lineTo(v.U(a), v.V(b)) : g.moveTo(v.U(a), v.V(b))));
    g.closePath();
    g.fill();
    g.stroke();
  };
  const linea = (v: ReturnType<typeof vista>, p: [number, number][], grosor: number) => {
    g.lineWidth = grosor * px;
    g.beginPath();
    p.forEach(([a, b], i) => (i ? g.lineTo(v.U(a), v.V(b)) : g.moveTo(v.U(a), v.V(b))));
    g.stroke();
  };
  const recortar = (x0: number, dibujar: () => void) => {
    g.save();
    g.beginPath();
    g.rect(x0, 0, tam / 2, tam / 2);
    g.clip();
    dibujar();
    g.restore();
  };
  recortar(0, () => {
    const v = vista(0);
    [-1, 1].forEach((s) => {
      g.fillStyle = g.strokeStyle = NEGRO;
      g.lineWidth = 7 * px;
      poligono(v, [[s * 0.44, 0.625], [s * 0.8, 0.665], [s * 0.86, 0.735], [s * 0.6, 0.7], [s * 0.45, 0.672]]);
      poligono(v, [[s * 0.64, 0.3], [s * 0.8, 0.34], [s * 0.79, 0.45], [s * 0.7, 0.42]]);
      g.fillStyle = g.strokeStyle = LUZ;
      linea(v, [[s * 0.465, 0.656], [s * 0.62, 0.683], [s * 0.84, 0.718]], 11);
      [0.58, 0.68, 0.765].forEach((x) => {
        g.beginPath();
        g.arc(v.U(s * x), v.V(0.655 + (x - 0.58) * 0.13), 12 * px, 0, Math.PI * 2);
        g.fill();
      });
    });
    g.fillStyle = g.strokeStyle = NEGRO;
    g.lineWidth = 8 * px;
    poligono(v, [[-0.56, 0.245], [0.56, 0.245], [0.5, 0.355], [-0.5, 0.355]]);
  });
  recortar(tam / 2, () => {
    const v = vista(tam / 2);
    g.fillStyle = g.strokeStyle = NEGRO;
    g.lineWidth = 7 * px;
    poligono(v, [[-0.62, 0.24], [0.62, 0.24], [0.54, 0.36], [-0.54, 0.36]]);
    linea(v, [[-0.62, 0.785], [0.62, 0.785]], 9);
    [-1, 1].forEach((s) => {
      g.fillStyle = g.strokeStyle = NEGRO;
      g.lineWidth = 7 * px;
      poligono(v, [[s * 0.4, 0.75], [s * 0.84, 0.74], [s * 0.86, 0.83], [s * 0.42, 0.81]]);
      g.strokeStyle = LUZ;
      linea(v, [[s * 0.43, 0.795], [s * 0.83, 0.81], [s * 0.82, 0.757], [s * 0.6, 0.762]], 12);
    });
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}
