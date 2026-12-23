import * as THREE from "three";

/** Una luz de estudio: un rectángulo que mira hacia el centro. */
export interface Tira {
  pos: [number, number, number];
  tam: [number, number];
  fuerza: number;
  color?: THREE.ColorRepresentation;
}

/**
 * Mapa de reflejos de un estudio con luces rectangulares, calculado una vez
 * en la tarjeta gráfica. No descarga imágenes.
 */
export function crearEntorno(gl: THREE.WebGLRenderer, tiras: Tira[], ambiente: THREE.ColorRepresentation = "#000000", desenfoque = 0) {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(ambiente);
  const geo = new THREE.PlaneGeometry(1, 1);
  const materiales = tiras.map((t) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color ?? "#ffffff").multiplyScalar(t.fuerza), side: THREE.DoubleSide });
    const malla = new THREE.Mesh(geo, m);
    malla.position.set(...t.pos);
    malla.lookAt(0, 0, 0);
    malla.scale.set(t.tam[0], t.tam[1], 1);
    escena.add(malla);
    return m;
  });
  const pmrem = new THREE.PMREMGenerator(gl);
  const destino = pmrem.fromScene(escena, desenfoque, 0.1, 100);
  pmrem.dispose();
  geo.dispose();
  materiales.forEach((m) => m.dispose());
  return destino;
}
