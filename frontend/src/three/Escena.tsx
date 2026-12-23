import { Component, lazy, MutableRefObject, ReactNode, RefObject, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { alturaPiso, distribuir, Distribucion, EspacioPlano, Plaza } from "./layout";
import { Maqueta } from "./Estructura";
import { Plazas } from "./Plazas";
import { crearEntorno } from "./entorno";
import { Vehiculo } from "./Vehiculo";
import { ControlEscena, PLACA_HISTORIA, plazaAsignada, capacidades3D } from "./control";
import { PALETA_CLARA, PALETA_OSCURA, PaletaEscena, TemaEscena, usePaleta } from "./tema";
import { rutaEntrada, TraficoContexto, ubicar, useTrafico } from "./rutas";
import { movimientoReducido, useApariencia } from "../lib/apariencia";
import { anotarError } from "../lib/diagnostico";

/**
 * Escena 3D del parqueadero: una maqueta flotante, sin entorno, con los
 * pisos, la rampa y los vehículos reales de la sede.
 *
 * Modos de cámara:
 * - portada: vuelo lento alrededor de la maqueta, con paralaje del mouse.
 * - historia: recorrido controlado por el scroll. Un carro llega, la placa
 *   abre la barrera, el sistema le asigna una plaza libre y estaciona.
 * - vivo: vista aérea de la sede con los cupos libres resaltados.
 * - panel: el usuario gira la cámara y elige plazas (personal y clientes).
 *
 * En el panel solo se dibuja cuando algo cambia (un giro, un vehículo que se
 * mueve); en los demás modos la cámara vuela y se dibuja siempre, salvo que
 * la escena no se vea.
 */
export type { ControlEscena, ModoEscena } from "./control";

const Efectos = lazy(() => import("./Efectos"));

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Fondo liso con una bruma suave detrás de la maqueta, sin entorno. */
function Fondo() {
  const p = usePaleta();
  const { scene } = useThree();
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 320;
    const g = c.getContext("2d")!;
    const base = g.createLinearGradient(0, 0, 0, 320);
    base.addColorStop(0, p.fondoArriba);
    base.addColorStop(1, p.fondoAbajo);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 320);
    // Bruma detrás de la maqueta
    g.setTransform(1.7, 0, 0, 1, 256, 150);
    const bruma = g.createRadialGradient(0, 0, 0, 0, 0, 190);
    bruma.addColorStop(0, p.bruma);
    bruma.addColorStop(1, "rgba(0,0,0,0)".replace("0,0,0", p.claro ? "255,255,255" : "10,14,24"));
    g.fillStyle = bruma;
    g.fillRect(-256, -200, 512, 500);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    scene.background = t;
    return () => {
      scene.background = null;
      t.dispose();
    };
  }, [p, scene]);
  return null;
}

/** Luz de estudio: un sol suave con sombras difusas y luz de relleno. */
function Luces({ d, pisoVisible }: { d: Distribucion; pisoVisible?: number | null }) {
  const p = usePaleta();
  const { gl, scene, invalidate } = useThree();
  const sol = useRef<THREE.DirectionalLight>(null);
  const [cx, , cz] = d.centro;
  const e = d.extension;
  useEffect(() => {
    const l = sol.current;
    if (!l) return;
    l.target.position.set(cx, 0, cz);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.left = cam.bottom = -e * 0.72;
    cam.right = cam.top = e * 0.72;
    cam.near = 1;
    cam.far = e * 4;
    cam.updateProjectionMatrix();
  }, [cx, cz, e]);
  // Reflejos de estudio en la pintura y el asfalto, sin descargar imágenes.
  useEffect(() => {
    const k = p.entorno;
    const e = crearEntorno(
      gl,
      [
        { pos: [0, 12, -2], tam: [30, 5], fuerza: 3.4 * k },
        { pos: [-14, 4.5, 6], tam: [22, 2.2], fuerza: 3 * k },
        { pos: [14, 4.5, -6], tam: [22, 2.2], fuerza: 2.4 * k, color: p.claro ? "#ffffff" : "#8fb2ff" },
        { pos: [4, 3.5, 14], tam: [18, 1.6], fuerza: 2.2 * k },
      ],
      p.claro ? "#55524d" : "#0b0e14",
      0.03
    );
    scene.environment = e.texture;
    invalidate();
    return () => {
      scene.environment = null;
      e.dispose();
    };
  }, [gl, scene, p, invalidate]);
  // Nada de lo que da sombra se mueve: se calcula al cambiar la maqueta y no
  // en cada cuadro.
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, d, p, pisoVisible, invalidate]);
  return (
    <>
      <hemisphereLight args={[p.cieloArriba, p.cieloAbajo, p.luzAmbiente]} />
      <directionalLight
        ref={sol}
        position={[cx - e * 0.55, e * 1.1, cz + e * 0.45]}
        intensity={p.luzSol}
        color={p.colorSol}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={6}
      />
      <directionalLight position={[cx + e * 0.6, e * 0.5, cz - e * 0.6]} intensity={p.luzSol * 0.28} color={p.claro ? "#ffffff" : "#7ea2ff"} />
    </>
  );
}

function Rig({ control, plazas, dist }: { control: MutableRefObject<ControlEscena>; plazas: Plaza[]; dist: Distribucion }) {
  const { camera, size } = useThree();
  const carro = useRef<THREE.Group>(null);
  const mirar = useRef(new THREE.Vector3(...dist.centro));
  const objetivo = plazaAsignada(plazas);
  const { movimiento } = useApariencia();
  const reducido = useMemo(() => movimientoReducido(), [movimiento]); // eslint-disable-line react-hooks/exhaustive-deps
  const trafico = useTrafico();

  // Recorrido del carro de la historia: borde de la maqueta -> barrera -> plaza.
  const ruta = useMemo(() => (objetivo ? rutaEntrada(dist, objetivo) : null), [dist, objetivo?.id_espacio]); // eslint-disable-line react-hooks/exhaustive-deps
  const tmp = useMemo(() => ({ cam: new THREE.Vector3(), look: new THREE.Vector3(), off: new THREE.Vector3() }), []);
  const cubierto = !!objetivo && objetivo.piso < dist.pisos;

  useEffect(() => {
    const c = carro.current;
    if (!c || !trafico) return;
    trafico.current.add(c);
    return () => {
      trafico.current.delete(c);
    };
  }, [trafico]);

  useFrame(({ clock }, dt) => {
    const c = control.current;
    const t = clock.elapsedTime;
    const { cam, look, off } = tmp;
    const vertical = size.width / size.height < 0.9;
    const ajuste = Math.min(1.8, Math.max(1, 1.25 / (size.width / size.height))); // aleja la cámara en pantallas angostas
    const p = c.modo === "historia" ? c.progreso : c.modo === "portada" || c.modo === "centrada" ? 0 : 1;
    const [cx, cy, cz] = dist.centro;
    const E = dist.extension;

    // Carro de la historia
    if (carro.current && ruta) {
      const s = p < 0.4 ? sstep(0, 0.22, p) * ruta.barrera : ruta.barrera + sstep(0.4, 0.74, p) * (ruta.largo - ruta.barrera);
      ubicar(ruta, s, carro.current);
      carro.current.visible = c.modo === "historia";
    }
    const pos = carro.current?.position ?? new THREE.Vector3(cx, 0, cz);
    const angulo = carro.current?.rotation.y ?? 0;

    // Cámara
    const rx = reducido ? 0 : c.raton.x;
    const ry = reducido ? 0 : c.raton.y;

    if (c.modo === "portada" || c.modo === "centrada") {
      // Vuelo lento alrededor de la maqueta.
      const ang = (vertical ? 2.2 : 2.35) + (reducido ? 0 : Math.sin(t * 0.07) * 0.22) + rx * 0.12;
      // En el modo centrado la cámara se aleja más en lienzos angostos para que la maqueta quepa entera.
      const lejos = c.modo === "centrada" ? Math.min(2.6, Math.max(1.25, 1.85 / (size.width / size.height))) : ajuste;
      const r = E * (vertical ? 1.45 : 1.3) * lejos;
      cam.set(cx + Math.cos(ang) * r, cy + E * (0.62 - ry * 0.06) * (c.modo === "centrada" ? lejos : 1), cz + Math.sin(ang) * r);
      if (c.modo === "centrada") look.set(cx, cy * 0.6, cz); // maqueta completa en el centro
      // En la portada, en pantalla ancha, la maqueta queda a la derecha del título.
      else look.set(cx - (vertical ? 0 : E * 0.26), cy * 0.6, cz - (vertical ? -E * 0.12 : E * 0.26));
    } else if (c.modo === "historia") {
      off.set(Math.sin(angulo), 0, Math.cos(angulo)); // adelante del carro
      if (p < 0.24) {
        cam.set(pos.x - off.x * 9 + off.z * 4, pos.y + 3.6, pos.z - off.z * 9 - off.x * 4);
        look.set(pos.x + off.x * 6, pos.y + 0.8, pos.z + off.z * 6);
      } else if (p < 0.4) {
        const k = sstep(0.24, 0.32, p);
        cam.set(pos.x - off.x * (9 - 5.5 * k) + off.z * (4 - 3 * k), pos.y + 3.6 - 2.3 * k, pos.z - off.z * (9 - 5.5 * k) - off.x * (4 - 3 * k));
        look.set(pos.x + off.x * (6 - 4 * k), pos.y + 0.8 - 0.2 * k, pos.z + off.z * (6 - 4 * k));
      } else if (cubierto && p < 0.78) {
        // Piso con otro encima: cámara baja que sigue al carro entre losas.
        cam.set(pos.x - off.x * 7.5 + off.z * 2.5, pos.y + 2.3, pos.z - off.z * 7.5 - off.x * 2.5);
        look.set(pos.x + off.x * 4, pos.y + 0.7, pos.z + off.z * 4);
      } else if (cubierto && objetivo) {
        // Vista lateral desde el carril hacia el carro estacionado.
        const k = sstep(0.78, 0.95, p);
        const lado = objetivo.zCarril - objetivo.z > 0 ? 1 : -1;
        cam.set(pos.x - 7 + 2 * k, pos.y + 2.7 - 0.2 * k, pos.z + lado * (10.5 - 1.5 * k));
        look.set(pos.x, pos.y + 0.6, pos.z);
      } else if (p < 0.78) {
        cam.set(pos.x - 11, pos.y + 14, pos.z + 13);
        look.set(pos.x + 2, pos.y, pos.z);
      } else {
        const k = sstep(0.78, 0.95, p);
        cam.set(pos.x - 11 + 11 * k, pos.y + 14 + 9 * k, pos.z + 13 - 12.5 * k);
        look.set(pos.x + 2 - 2 * k, pos.y, pos.z);
      }
    } else if (c.modo === "vivo") {
      // La maqueta queda a la derecha; el texto ocupa la izquierda.
      const angosta = size.width < 900;
      const corrimiento = angosta ? 0 : E * 0.32;
      cam.set(cx - corrimiento - E * 0.35 + rx * 3, cy + E * 0.62 * ajuste, cz + E * 0.62 * ajuste + ry * 3);
      look.set(cx - corrimiento, cy * 0.5, cz);
    }

    if (c.modo !== "panel") {
      const k = 1 - Math.exp(-dt * (c.modo === "historia" ? 6 : 2.2));
      camera.position.lerp(cam, k);
      mirar.current.lerp(look, k);
      camera.lookAt(mirar.current);
    }
  });

  return (
    <>
      <group ref={carro}>
        <Vehiculo tipo="AUTOMOVIL" color="#2f6fd6" marca="Mazda" placa={PLACA_HISTORIA} luces cerca />
      </group>
      {objetivo && <ResaltarPlaza plaza={objetivo} control={control} />}
    </>
  );
}

/** Anillo que pulsa sobre la plaza asignada durante la historia. */
function ResaltarPlaza({ plaza, control }: { plaza: Plaza; control: MutableRefObject<ControlEscena> }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const p = control.current.progreso;
    const visible = control.current.modo === "historia" && p > 0.38;
    m.visible = visible;
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = visible ? 0.35 + Math.sin(clock.elapsedTime * 6) * 0.25 : 0;
  });
  return (
    <mesh ref={ref} position={[plaza.x, plaza.y + 0.04, plaza.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[plaza.ancho - 0.2, plaza.fondo - 0.2]} />
      <meshBasicMaterial color="#3ddc97" transparent opacity={0.4} toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** Cámara del panel: se puede girar; al elegir un piso, mira a su altura. */
function CamaraPanel({ d, pisoVisible }: { d: Distribucion; pisoVisible?: number | null }) {
  const { camera, gl, invalidate } = useThree();
  const controles = useRef<OrbitControls | null>(null);
  const [cx, cy, cz] = d.centro;
  const E = d.extension;
  const yObjetivo = pisoVisible != null && d.pisos > 1 ? alturaPiso(pisoVisible) + 0.5 : cy * 0.6;

  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.maxPolarAngle = Math.PI / 2.2;
    c.minDistance = 8;
    const alCambiar = () => invalidate();
    c.addEventListener("change", alCambiar);
    controles.current = c;
    return () => {
      c.removeEventListener("change", alCambiar);
      c.dispose();
      controles.current = null;
    };
  }, [camera, gl, invalidate]);

  useEffect(() => {
    camera.position.set(cx - E * 0.5, cy + E * 0.78, cz + E * 0.92);
    camera.lookAt(cx, cy * 0.6, cz);
    if (controles.current) {
      controles.current.maxDistance = E * 2.4 + 20;
      controles.current.target.set(cx, cy * 0.6, cz);
    }
    invalidate();
  }, [cx, cy, cz, E, camera, invalidate]);
  useEffect(() => invalidate(), [yObjetivo, invalidate]);

  useFrame((_, dt) => {
    const c = controles.current;
    if (!c) return;
    const dy = yObjetivo - c.target.y;
    if (Math.abs(dy) > 0.01) {
      const paso = dy * Math.min(1, Math.min(dt, 0.1) * 4);
      c.target.y += paso;
      camera.position.y += paso;
      invalidate();
    }
    // Mientras quede impulso, `update` avisa el cambio y pide otro cuadro.
    c.update();
  });
  return null;
}

/** Etiqueta de la plaza bajo el mouse: HTML de la página, ubicado desde la escena. */
function UbicarEtiqueta({ plaza, etiqueta }: { plaza: Plaza | null; etiqueta: RefObject<HTMLDivElement> }) {
  const { camera, size, invalidate } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => invalidate(), [plaza, invalidate]);
  useFrame(() => {
    const e = etiqueta.current;
    if (!e || !plaza) return;
    v.set(plaza.x, plaza.y + (plaza.tipo === "AUTOMOVIL" ? 2.2 : 1.6), plaza.z).project(camera);
    e.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -100%)`;
  });
  return null;
}

/**
 * Compila los sombreadores apenas la escena está armada, aunque aún no se
 * vea: así el primer cuadro al abrir la sección no congela la pantalla.
 */
function Precompilar() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        // compileAsync no bloquea la página donde el navegador compila en paralelo.
        const r = gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
        if (r.compileAsync) r.compileAsync(scene, camera).catch(() => undefined);
        else gl.compile(scene, camera);
      } catch {
        /* si falla, se compila al dibujar, como antes */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [gl, scene, camera]);
  return null;
}

/**
 * Vigila la fluidez cuando la escena se dibuja sin parar. Si el equipo no
 * alcanza, primero baja la resolución y después quita los efectos.
 */
function Calidad({ alBajar }: { alBajar: () => void }) {
  const { setDpr, gl, frameloop } = useThree();
  const e = useRef({ suma: 0, n: 0, nivel: 0 });
  useFrame((_, dt) => {
    const q = e.current;
    if (frameloop !== "always" || dt > 0.25 || q.nivel > 2) return;
    q.suma += dt;
    q.n += 1;
    if (q.n < 50) return;
    const medio = q.suma / q.n;
    q.suma = q.n = 0;
    if (medio < 1 / 38) return;
    q.nivel += 1;
    if (q.nivel === 2) alBajar();
    else setDpr(Math.max(0.8, gl.getPixelRatio() * 0.75));
  });
  return null;
}

function Contenido({
  espacios,
  control,
  resaltarTipo,
  resaltarId,
  pisoVisible,
  onSeleccionar,
  etiqueta,
  alApuntar,
  apuntada,
}: {
  espacios: EspacioPlano[];
  control: MutableRefObject<ControlEscena>;
  resaltarTipo?: number | null;
  resaltarId?: number | null;
  pisoVisible?: number | null;
  onSeleccionar?: (p: Plaza) => void;
  etiqueta: RefObject<HTMLDivElement>;
  alApuntar: (p: Plaza | null) => void;
  apuntada: Plaza | null;
}) {
  const [efectos, setEfectos] = useState(EFECTOS);
  const dist = useMemo(() => distribuir(espacios), [espacios]);
  const modo = control.current.modo;
  const paleta = usePaleta();
  const registro = useRef(new Set<THREE.Object3D>());

  return (
    <TraficoContexto.Provider value={registro}>
      <Fondo />
      <Luces d={dist} pisoVisible={pisoVisible} />
      <Maqueta d={dist} pisoVisible={pisoVisible} />
      <Plazas
        dist={dist}
        resaltarTipo={resaltarTipo}
        resaltarId={resaltarId}
        interactiva={modo === "panel"}
        pisoVisible={pisoVisible}
        onSeleccionar={onSeleccionar}
        onApuntar={alApuntar}
      />
      {modo !== "panel" && <Rig control={control} plazas={dist.plazas} dist={dist} />}
      {modo === "panel" && <CamaraPanel d={dist} pisoVisible={pisoVisible} />}
      {modo === "panel" && <UbicarEtiqueta plaza={apuntada} etiqueta={etiqueta} />}
      <Calidad alBajar={() => setEfectos(false)} />
      {/* Solo si el equipo tiene texturas de punto flotante; mientras cargan, la escena ya se ve. */}
      {efectos && (
        <Suspense fallback={null}>
          <Efectos claro={paleta.claro} />
        </Suspense>
      )}
    </TraficoContexto.Provider>
  );
}

export interface EscenaProps {
  espacios: EspacioPlano[];
  control: MutableRefObject<ControlEscena>;
  resaltarTipo?: number | null;
  /** Plaza que pulsa para señalarla (por ejemplo, la reservada por el cliente). */
  resaltarId?: number | null;
  /** Piso que se ve completo; los demás quedan translúcidos. null = todos. */
  pisoVisible?: number | null;
  onSeleccionar?: (p: Plaza) => void;
  /** Deja de dibujar mientras otra vista la tapa. */
  pausada?: boolean;
  className?: string;
}

const EFECTOS = capacidades3D().efectos;

/**
 * Si la escena falla al dibujarse (un navegador sin las funciones gráficas
 * necesarias), se muestra el fondo sin maqueta en lugar de tumbar la página.
 */
class RespaldoEscena extends Component<{ className?: string; children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("Parkway: la escena 3D no se pudo dibujar en este navegador.", error);
    anotarError("escena 3D", error);
  }
  render() {
    return this.state.fallo ? <div className={`${this.props.className ?? ""} escena-sin-3d`} /> : this.props.children;
  }
}

let fuentesListas: Promise<unknown> | null = null;
function esperarFuentes() {
  fuentesListas ??= Promise.race([
    document.fonts.load('800 40px "Big Shoulders Display"'),
    new Promise((r) => setTimeout(r, 1500)),
  ]);
  return fuentesListas;
}

export default function Escena({ espacios, control, resaltarTipo, resaltarId, pisoVisible, onSeleccionar, pausada = false, className }: EscenaProps) {
  const [listo, setListo] = useState(false);
  // Si el navegador apaga el contexto 3D (por ejemplo, por falta de memoria
  // gráfica), se crea uno nuevo; tras tres intentos se deja de insistir.
  const [intento, setIntento] = useState(0);
  const { tema } = useApariencia();
  const paleta: PaletaEscena = tema === "claro" ? PALETA_CLARA : PALETA_OSCURA;
  useEffect(() => {
    let vivo = true;
    esperarFuentes().then(() => vivo && setListo(true));
    return () => {
      vivo = false;
    };
  }, []);
  // Fuera de la pantalla no se dibuja nada.
  const caja = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!listo || !caja.current || !("IntersectionObserver" in window)) return;
    const o = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px" });
    o.observe(caja.current);
    return () => o.disconnect();
  }, [listo]);
  const etiqueta = useRef<HTMLDivElement>(null);
  const [apuntada, setApuntada] = useState<Plaza | null>(null);
  const enPanel = control.current.modo === "panel";
  if (!listo) return <div className={className} />;
  return (
    <RespaldoEscena className={className}>
    <div ref={caja} className={className} aria-hidden={!enPanel}>
      <Canvas
        key={intento}
        shadows="soft"
        frameloop={!visible || pausada ? "never" : enPanel ? "demand" : "always"}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
              anotarError("escena 3D", `el navegador apagó el contexto WebGL (intento ${intento + 1})`);
              if (intento < 3) setTimeout(() => setIntento((i) => i + 1), 400);
            },
            { once: true }
          );
        }}
        dpr={[1, 1.6]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 32, near: 0.5, far: 1200, position: [-80, 60, 80] }}
      >
        <TemaEscena.Provider value={paleta}>
          <Suspense fallback={null}>
            <Precompilar />
            <Contenido
              espacios={espacios}
              control={control}
              resaltarTipo={resaltarTipo}
              resaltarId={resaltarId}
              pisoVisible={pisoVisible}
              onSeleccionar={onSeleccionar}
              etiqueta={etiqueta}
              alApuntar={setApuntada}
              apuntada={apuntada}
            />
          </Suspense>
        </TemaEscena.Provider>
      </Canvas>
      {enPanel && apuntada && (
        <div ref={etiqueta} className="etiqueta-3d">
          <strong>{apuntada.codigo}</strong>
          <span>
            {apuntada.estado === "RESERVADO"
              ? `Reservado${apuntada.placa ? ` para ${apuntada.placa}` : ""}`
              : apuntada.placa ?? (apuntada.estado === "LIBRE" ? "Libre" : apuntada.estado === "FUERA_DE_SERVICIO" ? "Fuera de servicio" : "Ocupado")}
          </span>
        </div>
      )}
    </div>
    </RespaldoEscena>
  );
}
