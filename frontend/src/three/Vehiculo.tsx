import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { dibujarPlaca, texturaPlaca, texturaSombra } from "./texturas";
import { mascaraFlota, ModeloFlota, modeloFlota, tipoFlota, TipoFlota } from "./flota";
import { materialVehiculo } from "./materialVehiculo";
import { PaletaEscena, usePaleta } from "./tema";
import { materialFantasmaVehiculo } from "./materiales";

/**
 * Vehículos de la maqueta. Los estacionados se dibujan juntos, por
 * instancias (`Estacionados`): una sala llena cuesta unas pocas llamadas a
 * la tarjeta gráfica. Los que se mueven se dibujan aparte (`Vehiculo`).
 */
const TAM_MASCARA = 512;

const cache = new Map<string, THREE.Material>();
function guardado(clave: string, crear: () => THREE.Material) {
  let m = cache.get(clave);
  if (!m) {
    m = crear();
    cache.set(clave, m);
  }
  return m;
}
const materialDe = (p: PaletaEscena, modelo: ModeloFlota, color: string, luces: number) =>
  guardado(`${p.claro ? "c" : "o"}-${modelo.tipo}-${color}-${luces}`, () =>
    materialVehiculo({ modelo, mascara: mascaraFlota(modelo.tipo, TAM_MASCARA), barniz: false, color, luces, vidrio: p.vidrio })
  );
const materialSombra = (p: PaletaEscena) =>
  guardado(`sombra-${p.claro}`, () => new THREE.MeshBasicMaterial({ map: texturaSombra(), transparent: true, opacity: p.sombra, depthWrite: false, color: "#000000" }));
const geoSombra = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Las placas de un modelo (adelante y atrás) en una sola malla. */
const geoPlacas = new Map<TipoFlota, THREE.BufferGeometry>();
function geometriaPlacas(m: ModeloFlota) {
  let g = geoPlacas.get(m.tipo);
  if (!g) {
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    m.placas.forEach((p, i) => {
      const s = p.atras ? -1 : 1;
      const a = (p.ancho * 1.15) / 2;
      const z = p.z + s * 0.02;
      pos.push(-s * a, p.y - a / 2, z, s * a, p.y - a / 2, z, s * a, p.y + a / 2, z, -s * a, p.y + a / 2, z);
      for (let k = 0; k < 4; k++) nor.push(0, 0, s);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    geoPlacas.set(m.tipo, g);
  }
  return g;
}

// ---------------------------------------------------------------------
// Un vehículo suelto (en movimiento)
// ---------------------------------------------------------------------
interface Props {
  tipo: string;
  color: string;
  marca?: string | null;
  placa?: string | null;
  luces?: boolean;
  /** Vehículo de un piso atenuado por el filtro de pisos: casi transparente. */
  fantasma?: boolean;
  /** Más polígonos, para cuando la cámara lo sigue de cerca. */
  cerca?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const Vehiculo = forwardRef<THREE.Group, Props>(function Vehiculo(
  { tipo, color, marca, placa, luces = false, fantasma = false, cerca = false, position, rotation },
  ref
) {
  const grupo = useRef<THREE.Group>(null);
  useImperativeHandle(ref, () => grupo.current as THREE.Group);
  const p = usePaleta();
  const m = modeloFlota(tipoFlota(tipo, marca), cerca ? "cerca" : "lejos");
  const textura = placa && !fantasma && m.placas.length ? texturaPlaca(placa) : null;
  return (
    <group ref={grupo} position={position} rotation={rotation}>
      <mesh geometry={geoSombra} material={materialSombra(p)} position={[0, 0.02, (m.frente + m.cola) / 2]} scale={[m.ancho * 1.5, 1, (m.frente - m.cola) * 1.22]} />
      <mesh geometry={m.geometria} material={fantasma ? materialFantasmaVehiculo(p) : materialDe(p, m, color, luces ? 1 : 0)} />
      {textura && (
        <mesh geometry={geometriaPlacas(m)}>
          <meshStandardMaterial map={textura} emissiveMap={textura} emissive="#ffffff" emissiveIntensity={0.3} roughness={0.5} />
        </mesh>
      )}
    </group>
  );
});

// ---------------------------------------------------------------------
// Vehículos estacionados, por instancias
// ---------------------------------------------------------------------
export interface Estacionado {
  id: number;
  tipo: string;
  marca?: string | null;
  color: string;
  placa?: string | null;
  posicion: [number, number, number];
  giro: number;
}

const matriz = new THREE.Matrix4();
const cuat = new THREE.Quaternion();
const escala = new THREE.Vector3();
const punto = new THREE.Vector3();
const ARRIBA = new THREE.Vector3(0, 1, 0);

/** Todas las placas de un grupo en una sola textura, y dónde quedó cada una. */
function atlasPlacas(placas: (string | null | undefined)[]) {
  const columnas = Math.min(8, Math.max(1, placas.length));
  const filas = Math.ceil(placas.length / columnas);
  const w = 256;
  const c = document.createElement("canvas");
  c.width = columnas * w;
  c.height = (filas * w) / 2;
  const g = c.getContext("2d")!;
  const donde = new Float32Array(placas.length * 2);
  placas.forEach((p, i) => {
    const x = i % columnas;
    const y = Math.floor(i / columnas);
    if (p) dibujarPlaca(g, p, x * w, (y * w) / 2, w);
    donde[i * 2] = x / columnas;
    donde[i * 2 + 1] = 1 - (y + 1) / filas;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { textura: t, donde, celda: new THREE.Vector2(1 / columnas, 1 / filas) };
}

function Grupo({ tipo, lista, fantasma }: { tipo: TipoFlota; lista: Estacionado[]; fantasma: boolean }) {
  const p = usePaleta();
  const m = modeloFlota(tipo, "lejos");
  const { gl, invalidate } = useThree();
  const cuerpo = useRef<THREE.InstancedMesh>(null);
  const sombra = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const a = cuerpo.current;
    const b = sombra.current;
    if (!a || !b) return;
    const color = new THREE.Color();
    lista.forEach((v, i) => {
      cuat.setFromAxisAngle(ARRIBA, v.giro);
      a.setMatrixAt(i, matriz.compose(punto.set(...v.posicion), cuat, escala.set(1, 1, 1)));
      a.setColorAt(i, color.set(fantasma ? "#ffffff" : v.color));
      punto.set(0, 0.02, (m.frente + m.cola) / 2).applyQuaternion(cuat);
      punto.x += v.posicion[0];
      punto.y += v.posicion[1];
      punto.z += v.posicion[2];
      b.setMatrixAt(i, matriz.compose(punto, cuat, escala.set(m.ancho * 1.5, 1, (m.frente - m.cola) * 1.22)));
    });
    a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    if (a.instanceColor) a.instanceColor.needsUpdate = true;
    a.computeBoundingSphere();
    b.computeBoundingSphere();
    gl.shadowMap.needsUpdate = true; // un vehículo más o uno menos cambia las sombras
    invalidate();
  }, [lista, fantasma, m, gl, invalidate]);

  const n = lista.length;
  const conPlacas = !fantasma && m.placas.length > 0 && lista.some((v) => v.placa);
  return (
    <group>
      <instancedMesh key={`c${n}${fantasma}`} ref={cuerpo} args={[m.geometria, fantasma ? materialFantasmaVehiculo(p) : materialDe(p, m, "#ffffff", 0), n]} material={fantasma ? materialFantasmaVehiculo(p) : materialDe(p, m, "#ffffff", 0)} castShadow={!fantasma} raycast={NADA} />
      <instancedMesh key={`s${n}`} ref={sombra} args={[geoSombra, materialSombra(p), n]} material={materialSombra(p)} visible={!fantasma} raycast={NADA} />
      {conPlacas && <PlacasJuntas modelo={m} lista={lista} />}
    </group>
  );
}
const NADA = () => null;

function PlacasJuntas({ modelo, lista }: { modelo: ModeloFlota; lista: Estacionado[] }) {
  const firma = lista.map((v) => `${v.placa}@${v.posicion.join(",")}`).join("|");
  const malla = useMemo(() => {
    const con = lista.filter((v) => v.placa);
    const { textura, donde, celda } = atlasPlacas(con.map((v) => v.placa));
    const g = geometriaPlacas(modelo).clone();
    g.setAttribute("aCelda", new THREE.InstancedBufferAttribute(donde, 2));
    const mat = new THREE.MeshStandardMaterial({ map: textura, emissiveMap: textura, emissive: "#ffffff", emissiveIntensity: 0.3, roughness: 0.5 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uCelda = { value: celda };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aCelda; uniform vec2 uCelda;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = aCelda + uv * uCelda; vEmissiveMapUv = vMapUv;");
    };
    mat.customProgramCacheKey = () => "placas";
    const im = new THREE.InstancedMesh(g, mat, con.length);
    con.forEach((v, i) => im.setMatrixAt(i, matriz.compose(punto.set(...v.posicion), cuat.setFromAxisAngle(ARRIBA, v.giro), escala.set(1, 1, 1))));
    im.computeBoundingSphere();
    im.raycast = NADA;
    return { im, soltar: () => [g, mat, textura, im].forEach((x) => x.dispose()) };
  }, [firma, modelo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => malla.soltar, [malla]);
  return <primitive object={malla.im} />;
}

export function Estacionados({ lista, fantasma }: { lista: Estacionado[]; fantasma: boolean }) {
  const grupos = useMemo(() => {
    const r = new Map<TipoFlota, Estacionado[]>();
    lista.forEach((v) => {
      const t = tipoFlota(v.tipo, v.marca);
      if (!r.has(t)) r.set(t, []);
      r.get(t)!.push(v);
    });
    return [...r];
  }, [lista]);
  return (
    <>
      {grupos.map(([t, l]) => (
        <Grupo key={t} tipo={t} lista={l} fantasma={fantasma} />
      ))}
    </>
  );
}
