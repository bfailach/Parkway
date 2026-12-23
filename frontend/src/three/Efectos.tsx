import { Bloom, EffectComposer, N8AO } from "@react-three/postprocessing";

/**
 * Sombreado suave entre piezas y, de noche, brillo de las luces. Va en un
 * archivo aparte: los celulares, que no lo usan, tampoco lo descargan.
 */
export default function Efectos({ claro }: { claro: boolean }) {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <N8AO halfRes aoRadius={2.2} distanceFalloff={1} intensity={claro ? 2.4 : 2} color={claro ? "#3d362c" : "#000000"} />
      {claro ? <></> : <Bloom intensity={0.5} luminanceThreshold={0.85} luminanceSmoothing={0.2} mipmapBlur />}
    </EffectComposer>
  );
}
