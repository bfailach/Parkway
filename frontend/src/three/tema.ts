/**
 * Paleta de la escena 3D. La sede se ve como una maqueta flotante sobre un
 * fondo liso y oscuro, sin entorno: una maqueta de noche, con concreto y
 * asfalto grises, líneas amarillas y luz suave con sombras difusas.
 */
export interface PaletaEscena {
  fondo: string;
  /** Color del degradado del fondo, arriba y abajo. */
  fondoArriba: string;
  fondoAbajo: string;
  /** Bruma detrás de la maqueta. */
  bruma: string;
  baseArriba: string;
  baseLado: string;
  anden: string;
  asfalto: string;
  asfaltoRampa: string;
  concreto: string;
  concretoOscuro: string;
  linea: string;
  flecha: string;
  peligroNegro: string;
  peligroAmarillo: string;
  nucleo: string;
  vidrioNucleo: string;
  pasto: string;
  vidrio: string;
  llanta: string;
  rin: string;
  interior: string;
  sombra: number;
  testigoBrillo: number;
  cieloArriba: string;
  cieloAbajo: string;
  luzAmbiente: number;
  luzSol: number;
  colorSol: string;
  intensidadSombra: number;
  entorno: number;
}

export const PALETA: PaletaEscena = {
  fondo: "#0c0f14",
  fondoArriba: "#151a22",
  fondoAbajo: "#07090c",
  bruma: "#1d2b47",
  baseArriba: "#2b3038",
  baseLado: "#1a1d23",
  anden: "#33383f",
  asfalto: "#1f2329",
  asfaltoRampa: "#23272e",
  concreto: "#555a62",
  concretoOscuro: "#41454c",
  linea: "#d9ad2b",
  flecha: "#c9ced6",
  peligroNegro: "#141518",
  peligroAmarillo: "#d9ad2b",
  nucleo: "#8d939c",
  vidrioNucleo: "#ffd58a",
  pasto: "#2e5a35",
  vidrio: "#0f151d",
  llanta: "#16181b",
  rin: "#b9c0c9",
  interior: "#121417",
  sombra: 0.75,
  testigoBrillo: 1.6,
  cieloArriba: "#8094bb",
  cieloAbajo: "#0b0c10",
  luzAmbiente: 0.7,
  luzSol: 1.3,
  colorSol: "#dfe8ff",
  intensidadSombra: 0.7,
  entorno: 0.6,
};
