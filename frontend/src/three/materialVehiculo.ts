import * as THREE from "three";
import { ModeloFlota } from "./flota";

/**
 * Material de los vehículos. Uno solo pinta la malla completa: la parte
 * (`aParte`) y la máscara deciden dónde va pintura, vidrio, caucho, metal o
 * luz, y recorta los guardabarros. El color sale de `color`, o del color de
 * cada instancia cuando se dibujan varios.
 */
export interface OpcionesMaterial {
  modelo: ModeloFlota;
  mascara: THREE.Texture;
  /** Con barniz (clearcoat): más real y más costoso. Solo en la vista de cerca. */
  barniz: boolean;
  color?: THREE.ColorRepresentation;
  /** 0 = luces apagadas, 1 = encendidas. */
  luces?: number;
  vidrio?: THREE.ColorRepresentation;
}

const VERTICE = /* glsl */ `
attribute float aParte;
varying float vParte;
varying vec3 vLocal;
varying vec2 vDesp;
`;

const FRAGMENTO = /* glsl */ `
uniform sampler2D uMascara;
uniform vec4 uRueda;   // eje delantero, eje trasero, radio, media carrocería
uniform vec4 uAlturas; // luces delante, luces detrás, alza, 1 si tiene máscara
uniform float uLuces;
uniform vec3 uVidrio;
varying float vParte;
varying vec3 vLocal;
varying vec2 vDesp;
float gRugoso; float gMetal; float gCapa; vec3 gLuz;
`;

const COLOR = /* glsl */ `
#include <color_fragment>
{
  int parte = int(vParte + 0.5);
  gRugoso = roughness; gMetal = metalness; gCapa = 1.0; gLuz = vec3(0.0);
  bool adelante = vLocal.z > 0.0;
  vec3 piel = texture2D(uMascara, vec2(vDesp.x, vDesp.y * 0.5)).rgb;
  vec2 uvCara = vec2((clamp(vLocal.x, -0.99, 0.99) + 1.0) * 0.25 + (adelante ? 0.0 : 0.5),
                     0.5 + clamp(vLocal.y - (adelante ? uAlturas.x : uAlturas.y), 0.0, 0.99) * 0.5);
  vec3 cara = texture2D(uMascara, uvCara).rgb;
  float vidrio = 0.0; float negro = 0.0; float luz = 0.0; float faldon = 0.0;
  if (parte == 0) {
    float z = adelante ? uRueda.x : uRueda.y;
    float d = length(vec2(vLocal.z - z, vLocal.y - uRueda.z));
    float costado = abs(vLocal.x);
    if (d < uRueda.z + 0.041 && costado > uRueda.w - 0.33) discard;
    vidrio = piel.r;
    negro = piel.g;
    if (adelante ? vLocal.z > uRueda.x + 0.3 : vLocal.z < uRueda.y - 0.42) {
      negro = max(negro, cara.g);
      luz = cara.b;
    }
    float piso = vLocal.y - uAlturas.z;
    faldon = step(d, uRueda.z + 0.088) * step(0.55, costado);
    faldon = max(faldon, step(piso, costado > 0.55 ? 0.285 : 0.25));
    negro = max(negro, faldon);
  } else if (parte == 5) vidrio = 1.0;
  else if (parte == 6 || parte == 7) luz = 1.0;

  if (parte == 0 || parte >= 4) {
    diffuseColor.rgb = mix(diffuseColor.rgb, uVidrio, vidrio);
    gMetal = mix(gMetal, 0.0, vidrio);
    gRugoso = mix(gRugoso, 0.04, vidrio);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), negro);
    gMetal = mix(gMetal, 0.0, negro);
    gRugoso = mix(gRugoso, 0.45, negro);
    gCapa = 1.0 - negro;
    if (luz > 0.0) {
      bool roja = parte == 7 || (parte == 0 && !adelante);
      vec3 apagada = roja ? vec3(0.2, 0.006, 0.012) : vec3(0.62, 0.66, 0.7);
      vec3 prendida = roja ? vec3(3.4, 0.05, 0.09) : vec3(5.0, 4.8, 4.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, apagada, luz);
      gMetal = mix(gMetal, 0.0, luz);
      gLuz = prendida * luz * uLuces;
    }
  }
  if (parte == 1) { diffuseColor.rgb = vec3(0.013); gRugoso = 0.72; gMetal = 0.0; gCapa = 0.0; }
  if (parte == 2) { diffuseColor.rgb = vec3(0.5, 0.51, 0.53); gRugoso = 0.26; gMetal = 1.0; gCapa = 0.0; }
  if (parte == 3) { diffuseColor.rgb = vec3(0.016); gRugoso = 0.5; gMetal = 0.0; gCapa = 0.0; }
  if (parte == 8) { diffuseColor.rgb = vec3(0.002); gRugoso = 1.0; gMetal = 0.0; gCapa = 0.0; }
}
`;

export function materialVehiculo({ modelo, mascara, barniz, color = "#ffffff", luces = 0, vidrio = "#0a0d12" }: OpcionesMaterial) {
  const m = barniz
    ? new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 })
    : new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.32 });
  const f = modelo.forma;
  const uniformes = {
    uMascara: { value: mascara },
    uRueda: { value: f ? new THREE.Vector4(f.ejes[0], f.ejes[1], f.radio, modelo.ancho / 2) : new THREE.Vector4() },
    uAlturas: { value: f ? new THREE.Vector4(f.luces[0], f.luces[1], f.alza, 1) : new THREE.Vector4() },
    uLuces: { value: luces },
    uVidrio: { value: new THREE.Color(vidrio) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTICE}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvParte = aParte; vLocal = position; vDesp = uv;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENTO}`)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRugoso;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = gMetal;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += gLuz;")
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${barniz ? "material.clearcoat *= gCapa;" : ""}`);
  };
  // Todos comparten el mismo programa en la tarjeta gráfica.
  m.customProgramCacheKey = () => `vehiculo-${barniz}`;
  return m;
}
