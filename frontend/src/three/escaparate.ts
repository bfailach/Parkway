import * as THREE from "three";
import { mascaraFlota, modeloFlota, tipoFlota } from "./flota";
import { materialVehiculo } from "./materialVehiculo";
import { crearEntorno } from "./entorno";
import { texturaPlaca } from "./texturas";

/**
 * Vista de cerca de un vehículo en su espacio, sobre un piso brillante y con
 * el fondo teñido del color de la carrocería.
 *
 * Está hecha con Three.js directo, sin React Three Fiber, para que la
 * pantalla del cliente descargue lo mínimo. Solo dibuja cuando algo cambia:
 * con el vehículo quieto no gasta batería.
 */
export interface DatosEscaparate {
  tipo: string;
  marca?: string | null;
  color: string;
  placa?: string | null;
  /** Vacío si el vehículo no está en un espacio: el piso queda liso. */
  espacio: string;
  claro: boolean;
}

/** Punto de la escena en píxeles del lienzo, para las etiquetas de la página. */
export interface Ancla {
  x: number;
  y: number;
}

interface Opciones {
  reducido: boolean;
  /** Se llama en cada cuadro con los puntos donde llegan las etiquetas. */
  alMover: (techo: Ancla, frente: Ancla) => void;
  alPerder: () => void;
}

const FONDO = /* glsl */ `
uniform vec3 uHorizonte; uniform vec3 uMedio; uniform vec3 uCielo;
vec3 fondo(float h) {
  vec3 c = mix(uHorizonte, uMedio, smoothstep(0.0, 0.14, h));
  return mix(c, uCielo, smoothstep(0.1, 0.42, h));
}
float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

const PISO = /* glsl */ `
${FONDO}
uniform sampler2D uReflejo; uniform vec2 uLienzo; uniform vec3 uBase; uniform vec4 uHuella; uniform float uFuerza; uniform float uSombra;
varying vec3 vMundo;
float ruido(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vMundo.xz;
  float grano = ruido(p * 2.2) * 0.55 + ruido(p * 5.3) * 0.3 + ruido(p * 13.0) * 0.15;
  // Sombra de contacto bajo el vehículo
  vec2 q = max(abs(p - vec2(0.0, uHuella.z)) - uHuella.xy + 0.28, 0.0);
  float sombra = 1.0 - smoothstep(0.0, 0.62, length(q));
  float luz = exp(-dot(p, p) * 0.035);
  vec3 c = uBase * (0.55 + 0.9 * luz) * (0.86 + 0.28 * grano) * (1.0 - uSombra * sombra);
  // Reflejo: la escena invertida, más borrosa donde el piso es más áspero
  vec2 uv = gl_FragCoord.xy / uLienzo;
  float nivel = 1.4 + grano * 2.6;
  vec2 paso = exp2(nivel) / uLienzo * 0.9;
  vec4 r = textureLod(uReflejo, uv, nivel) * 0.4;
  r += textureLod(uReflejo, uv + vec2(paso.x, 0.0), nivel) * 0.15;
  r += textureLod(uReflejo, uv - vec2(paso.x, 0.0), nivel) * 0.15;
  r += textureLod(uReflejo, uv + vec2(0.0, paso.y), nivel) * 0.15;
  r += textureLod(uReflejo, uv - vec2(0.0, paso.y), nivel) * 0.15;
  vec3 v = normalize(cameraPosition - vMundo);
  float fresnel = 0.1 + 0.9 * pow(1.0 - max(v.y, 0.0), 4.0);
  c = c * (1.0 - r.a * fresnel * uFuerza) + r.rgb * fresnel * uFuerza;
  // El piso se pierde en el fondo
  c = mix(c, uHorizonte, smoothstep(2.8, 10.5, length(p)));
  gl_FragColor = vec4(c + (azar(gl_FragCoord.xy) - 0.5) / 400.0, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const CIELO = /* glsl */ `
${FONDO}
varying vec3 vMundo;
void main() {
  vec3 d = normalize(vMundo - cameraPosition);
  gl_FragColor = vec4(fondo(max(d.y, 0.0)) + (azar(gl_FragCoord.xy) - 0.5) / 400.0, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const VERT = /* glsl */ `
varying vec3 vMundo;
void main() { vec4 m = modelMatrix * vec4(position, 1.0); vMundo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;

const GIRO_INICIAL = -0.7;
const reposo = 0.0004;

export class Escaparate {
  private gl: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(20, 1, 1, 90);
  private vehiculo = new THREE.Group();
  private piso: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private cielo: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private pintado = new THREE.Group();
  private reflejo: THREE.WebGLRenderTarget;
  private entorno: THREE.WebGLRenderTarget | null = null;
  private foco = new THREE.DirectionalLight("#ffffff", 1);
  private desechar: { dispose: () => void }[] = [];
  private giro = GIRO_INICIAL;
  private alza = 0.17;
  private vGiro = 0;
  private entrada = 1;
  private cuadro = 0;
  private antes = 0;
  private lento = 0;
  private escala: number;
  private puntero: { id: number; x: number; y: number } | null = null;
  private techo = new THREE.Vector3();
  private frente = new THREE.Vector3();
  private proy = new THREE.Vector3();
  private vivo = true;
  private ancho = 1;
  private alto = 1;
  private observador: ResizeObserver;
  readonly lienzo: HTMLCanvasElement;

  constructor(private caja: HTMLElement, private op: Opciones) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.lienzo = this.gl.domElement;
    this.escala = Math.min(window.devicePixelRatio || 1, 2);
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.info.autoReset = false;
    this.lienzo.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
    caja.appendChild(this.lienzo);

    this.reflejo = new THREE.WebGLRenderTarget(2, 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
    const comunes = { uHorizonte: { value: new THREE.Color() }, uMedio: { value: new THREE.Color() }, uCielo: { value: new THREE.Color() } };
    this.cielo = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: CIELO, uniforms: comunes, side: THREE.BackSide, depthWrite: false }));
    this.piso = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: PISO,
        uniforms: {
          ...comunes,
          uReflejo: { value: this.reflejo.texture },
          uLienzo: { value: new THREE.Vector2() },
          uBase: { value: new THREE.Color() },
          uHuella: { value: new THREE.Vector4() },
          uFuerza: { value: 1 },
          uSombra: { value: 0.96 },
        },
      })
    );
    this.foco.position.set(-3, 6, 5);
    this.escena.add(this.cielo, this.piso, this.pintado, this.vehiculo, this.foco);

    this.lienzo.addEventListener("pointerdown", this.tomar);
    this.lienzo.addEventListener("pointermove", this.arrastrar);
    this.lienzo.addEventListener("pointerup", this.soltar);
    this.lienzo.addEventListener("pointercancel", this.soltar);
    this.lienzo.addEventListener("webglcontextlost", this.perder);
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(caja);
  }

  /** Cambia el vehículo, su espacio o el tema. */
  poner(d: DatosEscaparate) {
    this.limpiar();
    const cerca = Math.max(this.caja.clientWidth, 320) * this.escala > 900;
    const tipo = tipoFlota(d.tipo, d.marca);
    const modelo = modeloFlota(tipo, "cerca");
    // Un vehículo distinto entra girando; un cambio de tema no lo mueve.
    const clave = `${d.placa}${d.espacio}${tipo}`;
    if (clave !== this.actual) {
      this.actual = clave;
      this.giro = GIRO_INICIAL;
      this.alza = 0.17;
      this.vGiro = 0;
      this.entrada = this.op.reducido ? 0 : 1;
    }
    const material = materialVehiculo({ modelo, mascara: mascaraFlota(tipo, cerca ? 2048 : 1024), barniz: true, color: d.color, luces: 1 });
    this.desechar.push(material);
    this.vehiculo.add(new THREE.Mesh(modelo.geometria, material));

    if (d.placa) {
      const textura = texturaPlaca(d.placa, 512);
      const m = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.4, envMapIntensity: 0.5, emissive: "#ffffff", emissiveMap: textura, emissiveIntensity: d.claro ? 0.1 : 0.35 });
      const marco = new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.5 });
      this.desechar.push(m, marco);
      modelo.placas.forEach((p) => {
        const g = new THREE.PlaneGeometry(p.ancho, p.ancho / 2);
        const b = new THREE.BoxGeometry(p.ancho + 0.018, p.ancho / 2 + 0.018, 0.05);
        const s = p.atras ? -1 : 1;
        const cara = new THREE.Mesh(g, m);
        cara.position.set(0, p.y, p.z + s * 0.012);
        if (p.atras) cara.rotation.y = Math.PI;
        const base = new THREE.Mesh(b, marco);
        base.position.set(0, p.y, p.z - s * 0.015);
        this.desechar.push(g, b);
        this.vehiculo.add(cara, base);
      });
    }

    const chico = tipo === "moto" || tipo === "bicicleta";
    if (d.espacio) this.pintarEspacio(d, chico, modelo.frente);

    this.iluminar(d);
    const h = this.piso.material.uniforms;
    h.uHuella.value.set(modelo.ancho / 2, (modelo.frente - modelo.cola) / 2, (modelo.frente + modelo.cola) / 2, 0);

    this.techo.set(0, modelo.alto, chico ? -0.2 : -0.35);
    this.frente.set(0, chico ? 0.95 : modelo.alto * 0.62, chico ? 0.4 : modelo.frente * 0.68);
    this.tam = chico ? 0.64 : 1;
    this.medir();
  }
  private tam = 1;
  private actual = "";
  private corrida = 0;

  /** Corre el vehículo a la izquierda cuando una ficha tapa la derecha. */
  margen(px: number) {
    this.corrida = px;
  }

  /** Líneas y código del espacio en el piso. */
  private pintarEspacio(d: DatosEscaparate, chico: boolean, frente: number) {
    const medio = chico ? 0.78 : 1.42;
    const largo = chico ? 2.7 : 5.7;
    const linea = new THREE.MeshBasicMaterial({ color: new THREE.Color("#f2b82a").multiplyScalar(d.claro ? 0.95 : 0.72) });
    const tira = new THREE.PlaneGeometry(chico ? 0.06 : 0.09, largo).rotateX(-Math.PI / 2);
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(tira, linea);
      m.position.set(s * medio, 0.004, -0.1);
      this.pintado.add(m);
    });
    const letrero = texturaLetrero(d.espacio);
    const alto = chico ? 0.42 : 0.74;
    const pintura = new THREE.MeshBasicMaterial({ map: letrero.textura, transparent: true, depthWrite: false, color: d.claro ? "#3a3f47" : "#c9ccd1" });
    const plano = new THREE.PlaneGeometry(alto * letrero.razon, alto).rotateX(-Math.PI / 2);
    const texto = new THREE.Mesh(plano, pintura);
    texto.position.set(0, 0.005, frente + alto * 0.5 + (chico ? 0.3 : 0.48));
    this.pintado.add(texto);
    this.desechar.push(linea, tira, pintura, plano, letrero.textura);
  }

  /** Luces de estudio y colores del fondo, a partir del color del vehículo. */
  private iluminar(d: DatosEscaparate) {
    const c = new THREE.Color(d.color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl, THREE.SRGBColorSpace);
    // Los blancos, grises y negros no tiñen el fondo.
    const croma = hsl.s * (1 - Math.abs(2 * hsl.l - 1));
    const s = croma < 0.14 ? 0.05 : Math.min(0.52, 0.22 + croma * 0.6);
    const u = this.piso.material.uniforms;
    const tono = (sat: number, l: number) => new THREE.Color().setHSL(hsl.h, sat, l, THREE.SRGBColorSpace);
    if (d.claro) {
      u.uHorizonte.value.copy(tono(s * 0.6, 0.86));
      u.uMedio.value.copy(tono(s * 0.55, 0.91));
      u.uCielo.value.copy(tono(s * 0.4, 0.96));
      u.uBase.value.copy(tono(s * 0.3, 0.8));
      u.uFuerza.value = 0.8;
      u.uSombra.value = 0.78;
    } else {
      u.uHorizonte.value.copy(tono(s, 0.17));
      u.uMedio.value.copy(tono(s, 0.12));
      u.uCielo.value.copy(tono(s * 0.6, 0.045));
      u.uBase.value.copy(tono(s * 0.6, 0.12));
      u.uFuerza.value = 1.05;
      u.uSombra.value = 0.96;
    }
    this.gl.toneMappingExposure = d.claro ? 0.98 : 1.15;
    this.entorno?.dispose();
    const k = d.claro ? 0.5 : 1;
    const relleno = tono(s * 0.5, 0.75);
    this.entorno = crearEntorno(
      this.gl,
      [
        { pos: [0.4, 5, -1.2], tam: [0.8, 5], fuerza: 7 * k },
        { pos: [-7, 2.9, 1], tam: [9, 0.7], fuerza: 9 * k, color: "#fff4e6" },
        { pos: [-6, 1, 1.5], tam: [8, 1.2], fuerza: 0.7 * k },
        { pos: [1.8, 2.2, 7.5], tam: [4.5, 0.6], fuerza: 6 * k },
        { pos: [5.5, 3, -5], tam: [6, 1.2], fuerza: 8 * k, color: relleno },
        { pos: [7, 2.2, 2.5], tam: [6, 0.7], fuerza: 5 * k },
        // El piso, casi negro: oscurece la parte baja de la carrocería
        { pos: [0, -1.4, 0.001], tam: [30, 30], fuerza: d.claro ? 0.35 : 0.012, color: relleno },
      ],
      d.claro ? tono(s * 0.2, 0.74) : tono(s * 0.6, 0.2),
      0.025
    );
    this.escena.environment = this.entorno.texture;
    this.foco.intensity = d.claro ? 1.6 : 1.1;
  }

  private limpiar() {
    this.vehiculo.clear();
    this.pintado.clear();
    this.desechar.forEach((x) => x.dispose());
    this.desechar = [];
  }

  private medir() {
    const a = this.caja.clientWidth;
    const b = this.caja.clientHeight;
    if (!a || !b) return;
    this.ancho = a;
    this.alto = b;
    this.gl.setPixelRatio(this.escala);
    this.gl.setSize(a, b, false);
    const w = Math.max(2, Math.round((a * this.escala) / 2));
    const h = Math.max(2, Math.round((b * this.escala) / 2));
    this.reflejo.setSize(w, h);
    this.piso.material.uniforms.uLienzo.value.set(a * this.escala, b * this.escala);
    this.camara.aspect = a / b;
    if (this.corrida) this.camara.setViewOffset(a, b, this.corrida / 2, 0, a, b);
    else this.camara.clearViewOffset();
    this.camara.updateProjectionMatrix();
    this.dibujarYa();
  }

  /** Gira el vehículo (por teclado). */
  girar(delta: number) {
    if (this.op.reducido) this.giro += delta;
    else this.vGiro += delta * 5;
    this.pedir();
  }

  private tomar = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.puntero = { id: e.pointerId, x: e.clientX, y: e.clientY };
    this.lienzo.setPointerCapture(e.pointerId);
    this.lienzo.style.cursor = "grabbing";
    this.vGiro = 0;
  };
  private arrastrar = (e: PointerEvent) => {
    if (!this.puntero || e.pointerId !== this.puntero.id) return;
    const dx = e.clientX - this.puntero.x;
    const dy = e.clientY - this.puntero.y;
    this.puntero.x = e.clientX;
    this.puntero.y = e.clientY;
    const paso = (dx / Math.max(320, this.ancho)) * Math.PI * 1.3;
    this.giro -= paso;
    this.vGiro = -paso * 60;
    if (e.pointerType === "mouse") this.alza = Math.min(0.6, Math.max(0.07, this.alza + (dy / this.alto) * 0.7));
    this.pedir();
  };
  private soltar = (e: PointerEvent) => {
    if (!this.puntero || e.pointerId !== this.puntero.id) return;
    this.puntero = null;
    this.lienzo.style.cursor = "grab";
    if (this.op.reducido) this.vGiro = 0;
    this.pedir();
  };
  private perder = (e: Event) => {
    e.preventDefault();
    this.vivo = false;
    this.op.alPerder();
  };

  private pedir() {
    if (!this.cuadro && this.vivo) this.cuadro = requestAnimationFrame(this.avanzar);
  }
  private dibujarYa() {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = 0;
    this.antes = 0;
    if (this.vivo) this.avanzar(performance.now());
  }

  private avanzar = (t: number) => {
    this.cuadro = 0;
    if (!this.vivo) return;
    const dt = this.antes ? Math.min(0.05, (t - this.antes) / 1000) : 1 / 60;
    if (this.antes) this.vigilar(t - this.antes);
    this.antes = t;
    if (!this.puntero && Math.abs(this.vGiro) > reposo) {
      this.giro += this.vGiro * dt;
      this.vGiro *= Math.exp(-dt * 4.5);
      if (Math.abs(this.vGiro) < 0.01) this.vGiro = 0;
    }
    if (this.entrada > 0) this.entrada = Math.max(0, this.entrada - dt / 1.3);
    this.dibujar();
    if (this.entrada > 0 || (!this.puntero && this.vGiro !== 0)) this.pedir();
    else this.antes = 0;
  };

  /** Si el equipo no alcanza a dibujar fluido, baja la resolución. */
  private vigilar(ms: number) {
    if (ms > 200) return;
    this.lento = ms > 30 ? this.lento + 1 : Math.max(0, this.lento - 0.5);
    if (this.lento > 8 && this.escala > 1) {
      this.escala = Math.max(1, this.escala * 0.75);
      this.lento = 0;
      queueMicrotask(() => this.medir());
    }
  }

  private dibujar() {
    const c = this.camara;
    const suave = this.entrada * this.entrada * this.entrada;
    const giro = this.giro + suave * 0.7;
    const razon = (this.ancho - this.corrida) / this.alto;
    // En pantallas angostas la cámara se aleja para que quepa completo.
    const d = 11 * this.tam * Math.max(1, 1.62 / razon) * (1 + suave * 0.12);
    const y = (razon < 1.2 ? 0.86 : 0.74) * this.tam;
    c.position.set(Math.sin(giro) * Math.cos(this.alza) * d, y + Math.sin(this.alza) * d, Math.cos(giro) * Math.cos(this.alza) * d);
    c.lookAt(0, y, 0.45 * this.tam);
    c.updateMatrixWorld();

    // 1. El vehículo invertido, para el reflejo del piso.
    this.piso.visible = this.cielo.visible = this.pintado.visible = false;
    this.vehiculo.scale.y = -1;
    // Las luces también se invierten: la parte de abajo refleja el piso, no el techo.
    this.escena.environmentRotation.z = Math.PI;
    this.foco.position.y = -6;
    this.gl.setRenderTarget(this.reflejo);
    this.gl.setClearColor(0, 0);
    this.gl.render(this.escena, c);
    // 2. La escena.
    this.vehiculo.scale.y = 1;
    this.escena.environmentRotation.z = 0;
    this.foco.position.y = 6;
    this.piso.visible = this.cielo.visible = this.pintado.visible = true;
    this.gl.setRenderTarget(null);
    this.gl.render(this.escena, c);

    this.op.alMover(this.enPantalla(this.techo), this.enPantalla(this.frente));
  }

  private enPantalla(p: THREE.Vector3): Ancla {
    this.proy.copy(p).project(this.camara);
    return { x: ((this.proy.x + 1) / 2) * this.ancho, y: ((1 - this.proy.y) / 2) * this.alto };
  }

  cerrar() {
    this.vivo = false;
    cancelAnimationFrame(this.cuadro);
    this.observador.disconnect();
    this.limpiar();
    this.entorno?.dispose();
    this.reflejo.dispose();
    [this.piso, this.cielo].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.lienzo.remove();
  }
}

/** Código del espacio como pintura en el piso, un poco gastada. */
function texturaLetrero(texto: string) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const fuente = '900 200px "Big Shoulders Display", "Arial Narrow", sans-serif';
  g.font = fuente;
  c.width = Math.ceil(g.measureText(texto).width) + 24;
  c.height = 200;
  g.font = fuente;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(texto, c.width / 2, 108);
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return { textura, razon: c.width / c.height };
}
