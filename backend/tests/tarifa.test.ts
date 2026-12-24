import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularMinutos, calcularValor } from "../src/services/tarifaService";

// Tarifa de automóvil del seed: hora 4.000, fracción 1.500, día 30.000
const auto = { valor_hora: 4000, valor_fraccion: 1500, valor_dia: 30000 };

test("cobra una fracción por los primeros minutos", () => {
  assert.equal(calcularValor(1, auto), 1500);
  assert.equal(calcularValor(15, auto), 1500);
  assert.equal(calcularValor(16, auto), 3000);
});

test("cobra horas completas más fracciones iniciadas", () => {
  assert.equal(calcularValor(60, auto), 4000);
  assert.equal(calcularValor(80, auto), 4000 + 2 * 1500); // 1 h 20 min
  assert.equal(calcularValor(125, auto), 2 * 4000 + 1500); // 2 h 5 min
});

test("las fracciones de una hora no cuestan más que la hora", () => {
  assert.equal(calcularValor(30, auto), 3000);
  assert.equal(calcularValor(31, auto), 4000); // 3 fracciones serían 4.500
  assert.equal(calcularValor(59, auto), 4000); // 4 fracciones serían 6.000
  assert.equal(calcularValor(110, auto), 8000); // 1 h 50 min cuesta lo mismo que 2 h
});

test("quedarse más tiempo nunca cuesta menos, y la pantalla calcula lo mismo que el servidor", async () => {
  const { calcularCobro } = await import("../../frontend/src/lib/tarifa");
  const tarifas = [
    auto,
    { valor_hora: 2000, valor_fraccion: 800, valor_dia: 15000 },
    { valor_hora: 600, valor_fraccion: 150, valor_dia: 6000 },
    { valor_hora: 4500, valor_fraccion: 1700, valor_dia: 34000 },
    { ...auto, tope_minuto: 230 },
  ];
  for (const t of tarifas) {
    let anterior = 0;
    for (let m = 1; m <= 2 * 1440 + 90; m++) {
      const valor = calcularValor(m, t);
      assert.ok(valor >= anterior, `${m} min cuesta ${valor}, menos que ${anterior}`);
      assert.equal(calcularCobro(m, t).total, valor, `${m} min`);
      anterior = valor;
    }
  }
});

test("el valor de un día no supera el valor_dia", () => {
  assert.equal(calcularValor(10 * 60, auto), 30000); // 10 h = 40.000 -> tope 30.000
  assert.equal(calcularValor(1440, auto), 30000);
});

test("suma días completos y el tiempo restante", () => {
  assert.equal(calcularValor(1440 + 30, auto), 30000 + 2 * 1500);
  assert.equal(calcularValor(2 * 1440 + 23 * 60, auto), 3 * 30000);
});

test("calcularMinutos redondea hacia arriba y nunca devuelve 0", () => {
  const t0 = new Date("2026-10-19T08:00:00Z");
  assert.equal(calcularMinutos(t0, new Date("2026-10-19T08:00:10Z")), 1);
  assert.equal(calcularMinutos(t0, new Date("2026-10-19T09:20:01Z")), 81);
  assert.equal(calcularMinutos(t0, t0), 1);
});
