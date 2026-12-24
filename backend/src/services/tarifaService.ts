/**
 * Cálculo del valor a cobrar.
 *
 * Reglas:
 * 1. Se cobra cada minuto iniciado. La permanencia mínima es 1 minuto.
 * 2. Por cada día completo (1440 minutos) se cobra el valor_dia.
 * 3. Para el tiempo restante del último día:
 *      horas completas x valor_hora
 *    + fracciones de 15 minutos iniciadas x valor_fraccion,
 *      que juntas nunca superan el valor_hora: 40 minutos no cuestan más que 1 hora
 * 4. El valor del tiempo restante nunca supera el valor_dia.
 * 5. Decreto Distrital 026 de 2026: el total nunca supera el tope por minuto
 *    multiplicado por los minutos de permanencia (tope_minuto). Así se cumple
 *    la ley aunque la tarifa configurada cobre por fracciones de 15 minutos
 *    o haya quedado por encima del tope.
 *
 * Ejemplo con automóvil (hora 4.000, fracción 1.500, día 30.000):
 *   1 h 20 min = 4.000 + 2 x 1.500 = 7.000
 */
export interface Tarifa {
  valor_hora: number;
  valor_fraccion: number;
  valor_dia: number;
  /** Tarifa máxima por minuto de la norma vigente para el tipo y la sede. */
  tope_minuto?: number | null;
}

export const MINUTOS_DIA = 1440;
export const MINUTOS_FRACCION = 15;

export function calcularMinutos(ingreso: Date, salida: Date): number {
  const ms = salida.getTime() - ingreso.getTime();
  return Math.max(1, Math.ceil(ms / 60000));
}

export function calcularValor(minutos: number, tarifa: Tarifa): number {
  if (!Number.isFinite(minutos) || minutos < 1) minutos = 1;
  const vh = Number(tarifa.valor_hora);
  const vf = Number(tarifa.valor_fraccion);
  const vd = Number(tarifa.valor_dia);

  const dias = Math.floor(minutos / MINUTOS_DIA);
  const resto = minutos % MINUTOS_DIA;

  const horas = Math.floor(resto / 60);
  const fracciones = Math.ceil((resto % 60) / MINUTOS_FRACCION);
  const valorResto = Math.min(horas * vh + Math.min(fracciones * vf, vh), vd);

  const valor = dias * vd + valorResto;
  const tope = tarifa.tope_minuto == null ? null : Number(tarifa.tope_minuto);
  return tope != null && Number.isFinite(tope) ? Math.min(valor, tope * minutos) : valor;
}
