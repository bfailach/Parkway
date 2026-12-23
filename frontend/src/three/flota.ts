import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { extremos, Forma, FORMAS, mallaCarroceria, mascaraCarroceria, TipoCarroceria } from "./formas";

/**
 * Vehículos de Parkway, cada uno en una sola malla: carrocería, ruedas,
 * espejos y luces van en la misma geometría y un atributo (`aParte`) le dice
 * al material qué es cada cosa. Así un vehículo completo se dibuja de una
 * vez y los estacionados se dibujan juntos, por instancias.
 *
 * Hay dos niveles de detalle: "lejos" para la maqueta y "cerca" para la
 * vista del vehículo.
 */
export type TipoFlota = TipoCarroceria | "moto" | "bicicleta";
export type Detalle = "lejos" | "cerca";

/** Partes que distingue el material (materialVehiculo.ts). */
export const PARTE = { carroceria: 0, llanta: 1, metal: 2, negro: 3, pintura: 4, vidrio: 5, faro: 6, stop: 7, hueco: 8 } as const;

export interface ModeloFlota {
  tipo: TipoFlota;
  geometria: THREE.BufferGeometry;
  /** null en motos y bicicletas, que no usan máscara. */
  forma: Forma | null;
  frente: number;
  cola: number;
  ancho: number;
  alto: number;
  /** Placas: posición, ancho y si mira hacia atrás. */
  placas: { z: number; y: number; ancho: number; atras: boolean }[];
}

type Pt = [number, number, number];
const EJE_Y = new THREE.Vector3(0, 1, 0);

/** Marca una geometría con su parte y la deja lista para unir. */
function pieza(g: THREE.BufferGeometry, parte: number, matriz?: THREE.Matrix4) {
  const n = g.attributes.position.count;
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute("aParte", new THREE.BufferAttribute(new Float32Array(n).fill(parte), 1));
  if (matriz) g.applyMatrix4(matriz);
  return g;
}

const en = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Tubo recto entre dos puntos. */
function tubo(a: Pt, b: Pt, r: number, parte: number, lados: number, r2 = r) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const m = new THREE.Matrix4().compose(va.add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(EJE_Y, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
  return pieza(new THREE.CylinderGeometry(r2, r, d.length(), lados), parte, m);
}

/** Sólido de revolución alrededor del eje de la rueda (x). Perfil: [radio, x]. */
function torno(perfil: [number, number][], parte: number, seg: number, m?: THREE.Matrix4) {
  const g = new THREE.LatheGeometry(perfil.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2);
  return pieza(g, parte, m);
}

/** Rueda de carro con el lado visible hacia +x. Radio 0.364; se escala. */
function rueda(cerca: boolean) {
  const seg = cerca ? 56 : 16;
  const llanta: [number, number][] = cerca
    ? [[0.262, 0.09], [0.272, 0.112], [0.295, 0.123], [0.325, 0.122], [0.35, 0.112], [0.361, 0.092], [0.364, 0.05], [0.364, -0.05], [0.361, -0.092], [0.34, -0.115], [0.27, -0.11]]
    : [[0.262, 0.1], [0.3, 0.122], [0.355, 0.1], [0.364, 0], [0.355, -0.1], [0.27, -0.11]];
  const p = [torno([...llanta].reverse(), PARTE.llanta, seg), torno([[0.262, 0.112], [0.248, 0.106], [0.236, 0.07], [0.232, 0.01]], PARTE.metal, seg)];
  p.push(torno([[0.25, -0.03], [0.17, 0], [0.0001, 0]], PARTE.negro, seg));
  if (cerca) p.push(torno([[0.05, 0.05], [0.046, 0.084], [0.03, 0.093], [0.0001, 0.093]], PARTE.metal, 24));
  // Diez radios en cinco parejas
  const pos: number[] = [];
  const idx: number[] = [];
  const pasos = cerca ? 10 : 2;
  const perfil: [number, number][] = [[-1, -0.03], [-0.8, 0], [0.8, 0], [1, -0.03]];
  for (let i = 0; i < 5; i++) {
    [-0.13, 0.13].forEach((lado) => {
      const base = pos.length / 3;
      for (let q = 0; q <= pasos; q++) {
        const f = q / pasos;
        const r = 0.035 + f * 0.212;
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2 + lado * (0.25 + f * 1.35);
        const w = 0.017 - 0.004 * f;
        const x = 0.086 - 0.012 * Math.sin(f * Math.PI) + 0.012 * f;
        perfil.forEach(([k, dx]) => pos.push(x + dx, r * Math.sin(a) + k * w * Math.cos(a), r * Math.cos(a) - k * w * Math.sin(a)));
      }
      for (let q = 0; q < pasos; q++) for (let k = 0; k < 3; k++) {
        const z = base + q * 4 + k;
        idx.push(z, z + 4, z + 1, z + 1, z + 4, z + 5);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  p.push(pieza(g, PARTE.metal));
  return mergeGeometries(p)!;
}

function construirCarro(tipo: TipoCarroceria, detalle: Detalle): ModeloFlota {
  const f = FORMAS[tipo];
  const cerca = detalle === "cerca";
  const [frente, cola] = extremos(f);
  const anchoMax = Math.max(...f.ancho.map((p) => p[1]));
  const partes: THREE.BufferGeometry[] = [pieza(mallaCarroceria(f, cerca ? 150 : 34, cerca ? 55 : 16), PARTE.carroceria)];

  const r = rueda(cerca);
  const k = f.radio / 0.364;
  f.ejes.forEach((z) => {
    [1, -1].forEach((s) => {
      partes.push(r.clone().applyMatrix4(en(s * (anchoMax - 0.142), f.radio, z, cerca ? s * 0.3 : 0, s > 0 ? 0 : Math.PI, 0, 1, k, k)));
      // Fondo del guardabarros: tapa el hueco que recorta el material
      partes.push(pieza(new THREE.CircleGeometry(f.radio + 0.07, cerca ? 32 : 12, -0.3, Math.PI + 0.6), PARTE.hueco, en(s * (anchoMax - 0.3), f.radio, z, 0, (s * Math.PI) / 2, 0)));
      const arco = new THREE.CylinderGeometry(f.radio + 0.05, f.radio + 0.05, 0.3, cerca ? 28 : 8, 1, true, Math.PI - 0.2, Math.PI + 0.4);
      arco.scale(-1, 1, 1); // se ve por dentro
      partes.push(pieza(arco, PARTE.hueco, en(s * (anchoMax - 0.17), f.radio, z, 0, 0, Math.PI / 2)));
    });
  });
  // Espejos
  const zEspejo = f.ventanas[0] - 0.21;
  const yEspejo = f.cintura.reduce((m, p) => (Math.abs(p[0] - zEspejo) < Math.abs(m[0] - zEspejo) ? p : m))[1] + 0.105;
  [1, -1].forEach((s) => {
    partes.push(pieza(new THREE.SphereGeometry(1, cerca ? 28 : 8, cerca ? 18 : 6), PARTE.pintura, en(s * (anchoMax + 0.06), yEspejo, zEspejo, 0, s * 0.18, 0, 0.115, 0.068, 0.085)));
    partes.push(pieza(new THREE.BoxGeometry(0.15, 0.022, 0.05), PARTE.negro, en(s * (anchoMax - 0.045), yEspejo - 0.05, zEspejo + 0.01, 0, 0, s * 0.3)));
  });
  if (tipo === "camioneta") {
    // Barras del techo
    [1, -1].forEach((s) => partes.push(tubo([s * 0.6, 1.67, 0.15], [s * 0.58, 1.65, -1.45], 0.018, PARTE.negro, cerca ? 10 : 4)));
  }
  const g = mergeGeometries(partes)!;
  g.computeBoundingSphere();
  return {
    tipo,
    geometria: g,
    forma: f,
    frente,
    cola,
    ancho: anchoMax * 2,
    alto: Math.max(...f.techo.map((p) => p[1])),
    placas: [
      { z: frente + 0.016, y: 0.455 + f.luces[0], ancho: 0.4, atras: false },
      { z: cola - 0.016, y: 0.56 + f.luces[1], ancho: 0.4, atras: true },
    ],
  };
}

/** Extruye un perfil lateral [z, y] a lo ancho, con los bordes redondeados. */
function extruir(puntos: [number, number][], ancho: number, bisel: number, cerca: boolean) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(([z, y]) => new THREE.Vector3(z, y, 0)), true, "centripetal");
  const forma = new THREE.Shape(curva.getPoints(cerca ? 56 : 18).map((v) => new THREE.Vector2(v.x, v.y)));
  const g = new THREE.ExtrudeGeometry(forma, { depth: Math.max(0.01, ancho - 2 * bisel), bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.8, bevelSegments: cerca ? 8 : 2, curveSegments: 1 });
  g.translate(0, 0, -(ancho - 2 * bisel) / 2);
  g.rotateY(-Math.PI / 2);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const unida = mergeVertices(g, 1e-4);
  unida.computeVertexNormals();
  return unida;
}

function construirMoto(detalle: Detalle): ModeloFlota {
  const cerca = detalle === "cerca";
  const l = cerca ? 14 : 5;
  const R = 0.31;
  const Z = 0.7;
  const p: THREE.BufferGeometry[] = [];
  [Z, -Z].forEach((z) => {
    const grosor = z > 0 ? 0.058 : 0.075;
    p.push(pieza(new THREE.TorusGeometry(R - 0.05, grosor, cerca ? 18 : 6, cerca ? 56 : 16), PARTE.llanta, en(0, R, z, 0, Math.PI / 2)));
    p.push(pieza(new THREE.TorusGeometry(R - 0.1, 0.016, cerca ? 8 : 4, cerca ? 48 : 14), PARTE.metal, en(0, R, z, 0, Math.PI / 2)));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      p.push(tubo([0, R, z], [0, R + (R - 0.09) * Math.sin(a), z + (R - 0.09) * Math.cos(a)], 0.017, PARTE.metal, cerca ? 8 : 3, 0.011));
    }
    // Buje y disco de freno
    p.push(pieza(new THREE.CylinderGeometry(0.045, 0.045, 0.13, cerca ? 20 : 6), PARTE.negro, en(0, R, z, 0, 0, Math.PI / 2)));
    [1, -1].forEach((s) => (cerca || s > 0) && p.push(pieza(new THREE.CylinderGeometry(0.13, 0.13, 0.006, cerca ? 36 : 8), PARTE.metal, en(s * 0.062, R, z, 0, 0, Math.PI / 2))));
  });
  // Horquilla, basculante y chasis
  [1, -1].forEach((s) => {
    p.push(tubo([s * 0.095, R, Z], [s * 0.095, 0.66, 0.55], 0.027, PARTE.negro, l));
    p.push(tubo([s * 0.095, 0.66, 0.55], [s * 0.095, 0.94, 0.42], 0.019, PARTE.metal, l));
    p.push(tubo([s * 0.1, R, -Z], [s * 0.085, 0.43, -0.12], 0.028, PARTE.negro, l));
    p.push(tubo([s * 0.09, 0.86, 0.4], [s * 0.115, 0.46, -0.14], 0.024, PARTE.pintura, l));
    p.push(tubo([s * 0.085, 0.74, -0.18], [s * 0.05, 0.86, -0.74], 0.015, PARTE.negro, l));
    // Manubrio, puños y espejos
    p.push(tubo([0, 0.97, 0.41], [s * 0.2, 1.03, 0.37], 0.014, PARTE.negro, l));
    p.push(tubo([s * 0.2, 1.03, 0.37], [s * 0.37, 1.02, 0.29], 0.018, PARTE.negro, l));
    if (cerca) {
      p.push(tubo([s * 0.24, 1.03, 0.36], [s * 0.3, 1.17, 0.36], 0.006, PARTE.negro, 6));
      p.push(pieza(new THREE.SphereGeometry(1, 20, 14), PARTE.negro, en(s * 0.32, 1.2, 0.355, 0, 0, 0, 0.058, 0.036, 0.014)));
      p.push(tubo([s * 0.06, 0.3, -0.12], [s * 0.19, 0.3, -0.14], 0.012, PARTE.metal, 8));
    }
  });
  // Motor
  p.push(pieza(new THREE.CylinderGeometry(0.13, 0.13, 0.3, cerca ? 28 : 8), PARTE.negro, en(0, 0.42, -0.02, 0, 0, Math.PI / 2)));
  p.push(pieza(new THREE.CylinderGeometry(0.085, 0.085, 0.33, cerca ? 24 : 6), PARTE.metal, en(0, 0.4, 0.03, 0, 0, Math.PI / 2)));
  const aletas = cerca ? 7 : 2;
  for (let i = 0; i < aletas; i++) {
    const f = i / Math.max(1, aletas - 1);
    p.push(pieza(new THREE.BoxGeometry(0.22, cerca ? 0.018 : 0.09, 0.2), PARTE.negro, en(0, 0.53 + f * 0.17, 0.13 + f * 0.05, -0.3)));
  }
  // Escape
  p.push(tubo([0.08, 0.52, 0.24], [0.1, 0.27, 0.18], 0.02, PARTE.metal, l));
  p.push(tubo([0.1, 0.27, 0.18], [0.15, 0.28, -0.3], 0.022, PARTE.metal, l));
  p.push(tubo([0.15, 0.28, -0.3], [0.175, 0.45, -0.72], 0.042, PARTE.negro, l, 0.052));
  // Tanque, cola, guardabarros y sillín
  p.push(pieza(extruir([[0.4, 0.82], [0.33, 0.96], [0.14, 1.0], [-0.08, 0.93], [-0.2, 0.82], [-0.05, 0.75], [0.2, 0.72]], 0.29, 0.1, cerca), PARTE.pintura));
  p.push(pieza(extruir([[-0.34, 0.78], [-0.46, 0.88], [-0.72, 0.95], [-0.9, 0.97], [-0.84, 0.88], [-0.6, 0.79]], 0.19, 0.06, cerca), PARTE.pintura));
  p.push(pieza(extruir([[-0.12, 0.83], [-0.2, 0.875], [-0.42, 0.87], [-0.64, 0.95], [-0.78, 0.975], [-0.6, 0.88], [-0.36, 0.8]], 0.23, 0.045, cerca), PARTE.negro));
  p.push(pieza(new THREE.TorusGeometry(R + 0.045, 0.012, 4, cerca ? 24 : 8, 1.6), PARTE.pintura, en(0, R, Z, 0, Math.PI / 2, 0).multiply(new THREE.Matrix4().makeRotationZ(0.75)).multiply(new THREE.Matrix4().makeScale(1, 1, 5))));
  // Farola, tablero, stop y portaplaca
  p.push(pieza(new THREE.SphereGeometry(1, cerca ? 28 : 8, cerca ? 20 : 6), PARTE.negro, en(0, 0.86, 0.53, 0, 0, 0, 0.105, 0.1, 0.09)));
  p.push(pieza(new THREE.SphereGeometry(1, cerca ? 28 : 8, cerca ? 16 : 5), PARTE.faro, en(0, 0.86, 0.578, 0, 0, 0, 0.082, 0.078, 0.052)));
  p.push(pieza(new THREE.BoxGeometry(0.14, 0.02, 0.09), PARTE.vidrio, en(0, 1.0, 0.47, 0.6)));
  p.push(pieza(new THREE.BoxGeometry(0.12, 0.028, 0.03), PARTE.stop, en(0, 0.925, -0.915)));
  p.push(tubo([0, 0.86, -0.82], [0, 0.66, -0.98], 0.014, PARTE.negro, l));
  const g = mergeGeometries(p)!;
  g.computeBoundingSphere();
  return { tipo: "moto", geometria: g, forma: null, frente: 1.02, cola: -1.0, ancho: 0.76, alto: 1.2, placas: [{ z: -1.0, y: 0.66, ancho: 0.24, atras: true }] };
}

function construirBicicleta(detalle: Detalle): ModeloFlota {
  const cerca = detalle === "cerca";
  const l = cerca ? 12 : 4;
  const R = 0.34;
  const Z = 0.52;
  const p: THREE.BufferGeometry[] = [];
  [Z, -Z].forEach((z) => {
    p.push(pieza(new THREE.TorusGeometry(R - 0.02, 0.02, cerca ? 12 : 4, cerca ? 64 : 18), PARTE.llanta, en(0, R, z, 0, Math.PI / 2)));
    p.push(pieza(new THREE.TorusGeometry(R - 0.045, 0.011, cerca ? 8 : 3, cerca ? 56 : 16), PARTE.metal, en(0, R, z, 0, Math.PI / 2)));
    const radios = cerca ? 24 : 6;
    for (let i = 0; i < radios; i++) {
      const a = (i / radios) * Math.PI * 2;
      const s = cerca ? (i % 2 ? 0.025 : -0.025) : 0;
      p.push(tubo([s, R, z], [0, R + (R - 0.05) * Math.sin(a), z + (R - 0.05) * Math.cos(a)], cerca ? 0.0016 : 0.004, PARTE.metal, 3));
    }
    p.push(pieza(new THREE.CylinderGeometry(0.022, 0.022, 0.1, cerca ? 16 : 5), PARTE.metal, en(0, R, z, 0, 0, Math.PI / 2)));
  });
  const eje: Pt = [0, 0.29, -0.06];
  const sillin: Pt = [0, 0.78, -0.2];
  const alto: Pt = [0, 0.82, 0.33];
  const bajo: Pt = [0, 0.7, 0.37];
  const M = PARTE.pintura;
  p.push(tubo(eje, sillin, 0.017, M, l), tubo(eje, bajo, 0.022, M, l), tubo([0, 0.75, -0.19], alto, 0.018, M, l), tubo(alto, bajo, 0.022, M, l));
  [1, -1].forEach((s) => {
    p.push(tubo([s * 0.02, eje[1], eje[2]], [s * 0.05, R, -Z], 0.01, M, l), tubo([s * 0.012, 0.75, -0.19], [s * 0.05, R, -Z], 0.009, M, l));
    p.push(tubo([s * 0.04, 0.66, 0.385], [s * 0.045, R, Z], 0.012, M, l));
    p.push(tubo([0, 0.9, 0.31], [s * 0.27, 0.92, 0.3], 0.012, PARTE.negro, l));
    p.push(tubo([s * 0.18, 0.915, 0.3], [s * 0.29, 0.92, 0.29], 0.017, PARTE.negro, l));
    p.push(tubo([s * 0.06, eje[1], eje[2]], [s * 0.07, eje[1] - s * 0.12, eje[2] - s * 0.11], 0.009, PARTE.metal, l));
    p.push(pieza(new THREE.BoxGeometry(0.09, 0.016, 0.07), PARTE.negro, en(s * 0.115, eje[1] - s * 0.12, eje[2] - s * 0.11)));
  });
  p.push(tubo(sillin, [0, 0.88, -0.225], 0.012, PARTE.metal, l), tubo(alto, [0, 0.91, 0.31], 0.014, PARTE.negro, l));
  p.push(pieza(extruir([[-0.08, 0.9], [-0.2, 0.915], [-0.34, 0.93], [-0.35, 0.89], [-0.2, 0.88]], 0.11, 0.02, cerca), PARTE.negro));
  p.push(pieza(new THREE.TorusGeometry(0.085, 0.006, 4, cerca ? 40 : 10), PARTE.metal, en(0.045, eje[1], eje[2], 0, Math.PI / 2)));
  const g = mergeGeometries(p)!;
  g.computeBoundingSphere();
  return { tipo: "bicicleta", geometria: g, forma: null, frente: 0.86, cola: -0.86, ancho: 0.58, alto: 0.95, placas: [] };
}

// ---------------------------------------------------------------------
// Catálogo: cada geometría y cada máscara se calculan una sola vez
// ---------------------------------------------------------------------
const modelos = new Map<string, ModeloFlota>();

export function modeloFlota(tipo: TipoFlota, detalle: Detalle): ModeloFlota {
  const clave = `${tipo}-${detalle}`;
  let m = modelos.get(clave);
  if (!m) {
    m = tipo === "moto" ? construirMoto(detalle) : tipo === "bicicleta" ? construirBicicleta(detalle) : construirCarro(tipo, detalle);
    modelos.set(clave, m);
  }
  return m;
}

const mascaras = new Map<string, THREE.Texture>();
let mascaraVacia: THREE.Texture | null = null;

export function mascaraFlota(tipo: TipoFlota, tam: number): THREE.Texture {
  if (tipo === "moto" || tipo === "bicicleta") {
    if (!mascaraVacia) {
      mascaraVacia = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      mascaraVacia.needsUpdate = true;
    }
    return mascaraVacia;
  }
  const clave = `${tipo}-${tam}`;
  let t = mascaras.get(clave);
  if (!t) {
    t = mascaraCarroceria(FORMAS[tipo], tam);
    mascaras.set(clave, t);
  }
  return t;
}

/**
 * Carrocería de cada vehículo. La base guarda la marca, no la carrocería:
 * cada marca toma la forma más común de sus carros en Colombia, y sin marca
 * se dibuja un sedán. Ninguna copia un modelo real.
 */
const CARROCERIA_POR_MARCA: Record<string, TipoCarroceria> = {
  chevrolet: "compacto",
  renault: "compacto",
  kia: "compacto",
  suzuki: "compacto",
  mazda: "sedan",
  volkswagen: "sedan",
  nissan: "sedan",
  toyota: "camioneta",
  hyundai: "camioneta",
  ford: "pickup",
};

export function tipoFlota(tipo: string, marca?: string | null): TipoFlota {
  if (tipo === "MOTOCICLETA") return "moto";
  if (tipo === "BICICLETA") return "bicicleta";
  return CARROCERIA_POR_MARCA[(marca ?? "").trim().toLowerCase()] ?? "sedan";
}
