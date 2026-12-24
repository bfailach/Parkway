import type { EspacioPlano } from "../three/layout";

/**
 * Plano fijo de la Sede Chapinero para el fondo de la bienvenida. Es solo
 * decoración: así la maqueta aparece de una vez, sin esperar al servidor.
 *
 * Cada plaza: código, piso y tipo (Automóvil, Motocicleta, Bicicleta) y, si
 * está ocupada, marca y color del vehículo.
 */
const PLAZAS = [
  "A-01 1 A|Volkswagen|Blanco", "A-02 1 A|Nissan|Plata", "A-03 1 A|Toyota|Blanco", "A-04 1 A", "A-05 1 A|Hyundai|Plata",
  "A-06 1 A|Chevrolet|Azul", "A-07 1 A|Toyota|Negro", "A-08 1 A|Chevrolet|Azul", "A-09 1 A|Toyota|Azul", "A-10 1 A|Toyota|Azul",
  "A-11 1 A|Chevrolet|Blanco", "A-12 1 A|Nissan|Rojo", "A-13 1 A", "A-14 1 A|Volkswagen|Negro", "A-15 1 A|Hyundai|Rojo",
  "2A-01 2 A", "2A-02 2 A|Nissan|Rojo", "2A-03 2 A|Renault|Plata", "2A-04 2 A|Chevrolet|Blanco", "2A-05 2 A|Mazda|Blanco",
  "2A-06 2 A", "2A-07 2 A", "2A-08 2 A|Mazda|Negro", "2A-09 2 A|Mazda|Azul", "2A-10 2 A|Chevrolet|Negro", "2A-11 2 A",
  "2A-12 2 A|Nissan|Plata", "2A-13 2 A", "2A-14 2 A|Kia|Rojo", "2A-15 2 A", "M-01 1 M", "M-02 1 M", "M-03 1 M",
  "M-04 1 M|Suzuki|Negro", "M-05 1 M|Honda|Gris", "M-06 1 M|AKT|Azul", "M-07 1 M|Bajaj|Rojo", "M-08 1 M|Yamaha|Blanco",
  "M-09 1 M|AKT|Azul", "M-10 1 M|Bajaj|Rojo", "B-01 1 B||Rojo", "B-02 1 B||Plata", "B-03 1 B||Rojo", "B-04 1 B||Gris",
  "B-05 1 B||Gris", "B-06 1 B",
];

const TIPOS: Record<string, [number, string]> = { A: [1, "AUTOMOVIL"], M: [2, "MOTOCICLETA"], B: [3, "BICICLETA"] };

export const MAQUETA_FONDO: EspacioPlano[] = PLAZAS.map((linea, i) => {
  const [plaza, marca, color] = linea.split("|");
  const [codigo, piso, letra] = plaza.split(" ");
  const [id_tipo, tipo] = TIPOS[letra];
  return { id_espacio: i + 1, codigo, piso: Number(piso), id_tipo, tipo, estado: marca === undefined ? "LIBRE" : "OCUPADO", marca, color };
});
