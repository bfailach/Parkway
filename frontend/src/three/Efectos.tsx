import { Bloom, EffectComposer, N8AO } from "@react-three/postprocessing";

/**
 * Sombreado suave entre piezas y brillo de las luces. Va en un
 * archivo aparte: los celulares, que no lo usan, tampoco lo descargan.
 */
export default function Efectos() {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <N8AO halfRes aoRadius={2.2} distanceFalloff={1} intensity={2} color="#000000" />
      <Bloom intensity={0.5} luminanceThreshold={0.85} luminanceSmoothing={0.2} mipmapBlur />
    </EffectComposer>
  );
}
