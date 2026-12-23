import { test } from "node:test";
import assert from "node:assert/strict";
import { validarRestablecer, validarSolicitud } from "../src/validators/recuperacionValidator";

test("la solicitud exige un correo válido", () => {
  assert.deepEqual(validarSolicitud({ correo: " Ana@Correo.co " }), { errores: {}, datos: { correo: "ana@correo.co" } });
  assert.ok(validarSolicitud({ correo: "ana" }).errores.correo);
  assert.ok(validarSolicitud({}).errores.correo);
});

test("restablecer exige código de 6 dígitos y la misma regla de contraseña del registro", () => {
  const solicitud = "0f8fad5b-d9cb-469f-a165-70867728950e";
  assert.deepEqual(validarRestablecer({ solicitud, codigo: "012 345", contrasena: "clave1234" }).errores, {});
  assert.ok(validarRestablecer({ solicitud: "x", codigo: "012345", contrasena: "clave1234" }).errores.codigo);
  assert.ok(validarRestablecer({ solicitud, codigo: "12345", contrasena: "clave1234" }).errores.codigo);
  assert.ok(validarRestablecer({ solicitud, codigo: "012345", contrasena: "soloLetras" }).errores.contrasena);
  assert.ok(validarRestablecer({ solicitud, codigo: "012345", contrasena: "corta1" }).errores.contrasena);
});
