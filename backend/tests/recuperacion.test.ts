import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarCelular, validarRestablecer, validarSolicitud } from "../src/validators/recuperacionValidator";

test("el celular se normaliza a 10 dígitos y solo se aceptan los de Colombia", () => {
  for (const v of ["3001234567", "300 123 4567", "+57 300-123-4567", "57 (300) 1234567"]) assert.equal(normalizarCelular(v), "3001234567");
  for (const v of ["", null, "6011234567", "300123456", "30012345678", "+1 300 123 4567", "+34 600123456"]) assert.equal(normalizarCelular(v), null);
});

test("la solicitud exige un canal y un contacto válidos", () => {
  assert.deepEqual(validarSolicitud({ canal: "CORREO", contacto: " Ana@Correo.co " }), { errores: {}, datos: { canal: "CORREO", contacto: "ana@correo.co" } });
  assert.ok(validarSolicitud({ canal: "CORREO", contacto: "ana" }).errores.contacto);
  assert.ok(validarSolicitud({ canal: "CELULAR", contacto: "ana@correo.co" }).errores.contacto);
  assert.ok(validarSolicitud({ contacto: "ana@correo.co" }).errores.canal);
});

test("restablecer exige código de 6 dígitos y la misma regla de contraseña del registro", () => {
  const solicitud = "0f8fad5b-d9cb-469f-a165-70867728950e";
  assert.deepEqual(validarRestablecer({ solicitud, codigo: "012 345", contrasena: "clave1234" }).errores, {});
  assert.ok(validarRestablecer({ solicitud: "x", codigo: "012345", contrasena: "clave1234" }).errores.codigo);
  assert.ok(validarRestablecer({ solicitud, codigo: "12345", contrasena: "clave1234" }).errores.codigo);
  assert.ok(validarRestablecer({ solicitud, codigo: "012345", contrasena: "soloLetras" }).errores.contrasena);
  assert.ok(validarRestablecer({ solicitud, codigo: "012345", contrasena: "corta1" }).errores.contrasena);
});
