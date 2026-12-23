/** Color del vehículo según el nombre guardado en la base de datos. */
const COLOR_POR_NOMBRE: Record<string, string> = {
  blanco: "#eef0f2",
  gris: "#8a9099",
  plata: "#c3c8ce",
  negro: "#24272c",
  rojo: "#c42a33",
  azul: "#2858a8",
  verde: "#2f6b4c",
  amarillo: "#efc22f",
  naranja: "#e4782d",
  "café": "#6e4c36",
  cafe: "#6e4c36",
  beige: "#d9caa9",
  vinotinto: "#6a1b2a",
};

export function colorDeNombre(nombre?: string | null): string | null {
  if (!nombre) return null;
  return COLOR_POR_NOMBRE[nombre.trim().toLowerCase()] ?? null;
}
