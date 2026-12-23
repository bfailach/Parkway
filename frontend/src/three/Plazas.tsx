import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { colorVehiculo, Distribucion, Plaza } from "./layout";
import { Estacionado, Estacionados, Vehiculo } from "./Vehiculo";
import { colorDeNombre } from "./colores";
import { usePaleta } from "./tema";
import { fundirCajas, materialEscena } from "./materiales";
import { rutaEntrada, rutaSalida, useRecorrido } from "./rutas";
import { movimientoReducido } from "../lib/apariencia";

/**
 * Plazas de la maqueta: líneas amarillas, testigo de estado al fondo de
 * cada plaza y el vehículo si está ocupada. Lo que se repite se dibuja
 * junto: una malla de líneas por piso y una instancia por testigo.
 *
 * Cuando una plaza pasa a ocupada (el operador registró el ingreso), el
 * vehículo aparece en el borde de la maqueta y hace todo el recorrido hasta
 * su plaza; cuando se libera, sale de reversa y se va por la barrera.
 */

const COLOR_ESTADO: Record<string, string> = {
  LIBRE: "#3ddc97",
  OCUPADO: "#ff4d5e",
  RESERVADO: "#4b90f5",
  FUERA_DE_SERVICIO: "#7b838c",
};
const COLOR_ESTADO_CLARO: Record<string, string> = {
  LIBRE: "#14a56c",
  OCUPADO: "#e0384a",
  RESERVADO: "#2f6fe0",
  FUERA_DE_SERVICIO: "#9aa2ab",
};

const colorDe = (p: Plaza) => colorDeNombre(p.color) ?? colorVehiculo(p.id_espacio);
const giroEnPlaza = (p: Plaza) => (p.fila === 1 ? Math.PI : 0);

interface Movimiento {
  clave: string;
  plaza: Plaza;
  llega: boolean;
}

/** Vehículo que recorre la maqueta: hacia su plaza o hacia la salida. */
function EnCamino({ m, dist, fantasma, alTerminar }: { m: Movimiento; dist: Distribucion; fantasma: boolean; alTerminar: (clave: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  // La ruta se calcula una sola vez, al montarse.
  const [ruta] = useState(() => (m.llega ? rutaEntrada(dist, m.plaza) : rutaSalida(dist, m.plaza)));
  useRecorrido(ruta, ref, () => alTerminar(m.clave));
  const inicio = ruta.tramos[0].curva.points[0];
  return (
    <Vehiculo
      ref={ref}
      tipo={m.plaza.tipo}
      color={colorDe(m.plaza)}
      marca={m.plaza.marca}
      placa={m.llega ? m.plaza.placa : null}
      luces
      fantasma={fantasma}
      position={m.llega ? [inicio.x, 0, inicio.z] : [m.plaza.x, m.plaza.y, m.plaza.z]}
      rotation={m.llega ? [0, Math.PI, 0] : [0, giroEnPlaza(m.plaza), 0]}
    />
  );
}

/** Líneas y conos de un piso, y sus vehículos estacionados. */
function PisoPlazas({ plazas, fantasma, enCamino }: { plazas: Plaza[]; fantasma: boolean; enCamino: Set<number> }) {
  const p = usePaleta();
  const lineas = useMemo(() => {
    const vistas = new Set<string>();
    const cajas: Parameters<typeof fundirCajas>[0] = [];
    plazas.forEach((q) =>
      [q.x - q.ancho / 2, q.x + q.ancho / 2].forEach((x) => {
        // Dos plazas vecinas comparten la línea.
        const clave = `${x.toFixed(2)},${q.z.toFixed(2)},${q.fondo}`;
        if (vistas.has(clave)) return;
        vistas.add(clave);
        cajas.push({ tam: [0.12, 0.02, q.fondo], pos: [x, q.y + 0.012, q.z] });
      })
    );
    return fundirCajas(cajas);
  }, [plazas]);
  useEffect(() => () => lineas.dispose(), [lineas]);

  const firma = plazas.map((q) => (q.estado === "OCUPADO" && !enCamino.has(q.id_espacio) ? `${q.id_espacio}${q.placa ?? ""}${q.marca ?? ""}${q.color ?? ""}` : "")).join("|");
  const estacionados = useMemo<Estacionado[]>(
    () =>
      plazas
        .filter((q) => q.estado === "OCUPADO" && !enCamino.has(q.id_espacio))
        .map((q) => ({ id: q.id_espacio, tipo: q.tipo, marca: q.marca, color: colorDe(q), placa: q.placa, posicion: [q.x, q.y, q.z], giro: giroEnPlaza(q) })),
    [firma, plazas[0]?.x, plazas.length] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <group>
      <mesh geometry={lineas} material={materialEscena(p, "linea", fantasma)} />
      <Estacionados lista={estacionados} fantasma={fantasma} />
      {plazas.filter((q) => q.estado === "FUERA_DE_SERVICIO").map((q) => (
        <group key={q.id_espacio} position={[q.x, q.y, q.z]}>
          {[-0.6, 0.6].map((dz) => (
            <group key={dz} position={[0, 0, dz]}>
              <mesh position={[0, 0.36, 0]} material={materialEscena(p, "cono", fantasma)}>
                <coneGeometry args={[0.22, 0.72, 14]} />
              </mesh>
              <mesh position={[0, 0.4, 0]} material={materialEscena(p, "blanco", fantasma)}>
                <cylinderGeometry args={[0.135, 0.165, 0.1, 14]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

const cajaTestigo = new THREE.BoxGeometry(1, 0.04, 0.14);
const planoPlaza = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();
const materialTestigo = new THREE.MeshBasicMaterial({ toneMapped: false });
const materialZona = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.18, depthWrite: false });

export function Plazas({
  dist,
  resaltarTipo,
  resaltarId,
  interactiva = false,
  pisoVisible,
  onSeleccionar,
  onApuntar,
}: {
  dist: Distribucion;
  resaltarTipo?: number | null;
  resaltarId?: number | null;
  interactiva?: boolean;
  pisoVisible?: number | null;
  onSeleccionar?: (p: Plaza) => void;
  /** La plaza bajo el mouse, para su etiqueta. */
  onApuntar?: (p: Plaza | null) => void;
}) {
  const paleta = usePaleta();
  const { invalidate } = useThree();
  const filtrado = pisoVisible != null && dist.pisos > 1;
  const fantasma = useCallback((q: Plaza) => filtrado && q.piso !== pisoVisible, [filtrado, pisoVisible]);

  // Compara con los datos anteriores para saber quién llegó y quién salió.
  // Se hace al dibujar: así el que llega nunca aparece ya estacionado.
  const [previa, setPrevia] = useState(dist);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  if (previa !== dist) {
    setPrevia(dist);
    const antes = new Map(previa.plazas.map((q) => [q.id_espacio, q]));
    const misma = previa.plazas.length === dist.plazas.length && dist.plazas.every((q) => antes.has(q.id_espacio));
    const nuevos: Movimiento[] = [];
    if (misma) {
      dist.plazas.forEach((q) => {
        const a = antes.get(q.id_espacio)!;
        const clave = `${q.id_espacio}-${q.id_registro ?? a.id_registro ?? ""}-${q.placa ?? a.placa ?? ""}`;
        if (a.estado !== "OCUPADO" && q.estado === "OCUPADO") nuevos.push({ clave: `e${clave}`, plaza: q, llega: true });
        // Sale el vehículo que estaba, con su placa, marca y color.
        else if (a.estado === "OCUPADO" && q.estado !== "OCUPADO") nuevos.push({ clave: `s${clave}`, plaza: { ...a, x: q.x, y: q.y, z: q.z }, llega: false });
      });
    }
    if (!misma) setMovimientos([]);
    else if (nuevos.length) {
      const ids = new Set(nuevos.map((n) => n.plaza.id_espacio));
      setMovimientos((m) => [...m.filter((x) => !ids.has(x.plaza.id_espacio) || !x.llega), ...nuevos]);
    }
  }
  const terminar = useCallback((clave: string) => setMovimientos((m) => m.filter((x) => x.clave !== clave)), []);
  const enCamino = useMemo(() => new Set(movimientos.filter((m) => m.llega).map((m) => m.plaza.id_espacio)), [movimientos]);

  const porPiso = useMemo(() => {
    const r = new Map<number, Plaza[]>();
    dist.plazas.forEach((q) => r.set(q.piso, [...(r.get(q.piso) ?? []), q]));
    return [...r];
  }, [dist]);

  // Testigos de estado y zonas resaltadas
  const testigos = useRef<THREE.InstancedMesh>(null);
  const zonas = useRef<THREE.InstancedMesh>(null);
  const [apuntada, setApuntada] = useState<number | null>(null);
  const resaltada = useCallback(
    (q: Plaza) => q.id_espacio === resaltarId || (resaltarTipo != null && q.id_tipo === resaltarTipo && q.estado === "LIBRE"),
    [resaltarId, resaltarTipo]
  );
  const colores = paleta.claro ? COLOR_ESTADO_CLARO : COLOR_ESTADO;
  const hayPulso = useMemo(() => !movimientoReducido() && dist.plazas.some((q) => resaltada(q) && !fantasma(q)), [dist, resaltada, fantasma]);

  const pintar = useCallback(
    (t: number | null) => {
      const m = testigos.current;
      if (!m) return;
      dist.plazas.forEach((q, i) => {
        const marcada = resaltada(q);
        if (t != null && !marcada) return;
        const atenuada = resaltarTipo != null && q.id_tipo !== resaltarTipo;
        const base = (atenuada ? 0.3 : q.estado === "LIBRE" ? 1.7 : 1.05) * paleta.testigoBrillo;
        const pulso = marcada && t != null ? 1 + Math.sin(t * 5) * 0.6 : 1;
        m.setColorAt(i, C.set(colores[q.estado]).multiplyScalar(base * pulso * (q.id_espacio === apuntada ? 1.6 : 1)));
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    },
    [dist, resaltada, resaltarTipo, paleta, colores, apuntada]
  );

  useLayoutEffect(() => {
    const a = testigos.current;
    const b = zonas.current;
    if (!a || !b) return;
    Q.identity();
    dist.plazas.forEach((q, i) => {
      const oculta = fantasma(q);
      const zFondo = q.z + (q.fila === 1 ? -q.fondo / 2 + 0.24 : q.fondo / 2 - 0.24);
      a.setMatrixAt(i, M.compose(V.set(q.x, q.y + 0.03, zFondo), Q, S.set(oculta ? 0 : q.ancho - 0.7, 1, 1)));
      b.setMatrixAt(i, M.compose(V.set(q.x, q.y + 0.022, q.z), Q, S.set(oculta ? 0 : q.ancho - 0.12, 1, q.fondo)));
    });
    a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    a.computeBoundingSphere();
    b.computeBoundingSphere();
    invalidate();
  }, [dist, fantasma, invalidate]);
  useLayoutEffect(() => {
    pintar(null);
    invalidate();
  }, [pintar, invalidate]);

  useFrame(({ clock }) => {
    if (!hayPulso) return;
    pintar(clock.elapsedTime);
    invalidate();
  });

  const apuntar = (e: ThreeEvent<PointerEvent> | null) => {
    const q = e?.instanceId != null ? dist.plazas[e.instanceId] : null;
    if (e) e.stopPropagation();
    if ((q?.id_espacio ?? null) === apuntada) return;
    setApuntada(q?.id_espacio ?? null);
    onApuntar?.(q);
    document.body.style.cursor = q ? "pointer" : "";
  };
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const iluminadas = dist.plazas.filter((q) => !fantasma(q) && (resaltada(q) || q.id_espacio === apuntada));
  const n = dist.plazas.length;
  return (
    <group>
      {porPiso.map(([piso, plazas]) => (
        <PisoPlazas key={piso} plazas={plazas} fantasma={filtrado && piso !== pisoVisible} enCamino={enCamino} />
      ))}
      <instancedMesh key={`t${n}`} ref={testigos} args={[cajaTestigo, materialTestigo, n]} />
      {/* Zonas clicables: no se dibujan, solo reciben el mouse */}
      <instancedMesh
        key={`z${n}`}
        ref={zonas}
        args={[planoPlaza, materialZona, n]}
        visible={false}
        {...(interactiva && {
          onPointerMove: apuntar,
          onPointerOut: () => apuntar(null),
          onClick: (e: ThreeEvent<MouseEvent>) => {
            if (e.instanceId == null || e.delta > 6) return;
            e.stopPropagation();
            onSeleccionar?.(dist.plazas[e.instanceId]);
          },
        })}
      />
      {iluminadas.length > 0 && <Zonas plazas={iluminadas} colores={colores} />}
      {movimientos.map((m) => (
        <EnCamino key={m.clave} m={m} dist={dist} fantasma={fantasma(m.plaza)} alTerminar={terminar} />
      ))}
    </group>
  );
}

/** Relleno de color sobre las plazas resaltadas. */
function Zonas({ plazas, colores }: { plazas: Plaza[]; colores: Record<string, string> }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    Q.identity();
    plazas.forEach((q, i) => {
      m.setMatrixAt(i, M.compose(V.set(q.x, q.y + 0.022, q.z), Q, S.set(q.ancho - 0.12, 1, q.fondo)));
      m.setColorAt(i, C.set(colores[q.estado]));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });
  return <instancedMesh key={plazas.length} ref={ref} args={[planoPlaza, materialZona, plazas.length]} raycast={() => null} />;
}
