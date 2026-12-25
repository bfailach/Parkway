import "./entorno";
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, cerrar, fallaCon, reiniciarBase, uno } from "./base";
import * as auth from "../../src/services/authService";
import * as usuarios from "../../src/services/usuarioService";
import { cuentasVisibles, retirarCuentasPrueba } from "../../src/services/cuentasPrueba";

const estado = async (correo: string) => (await uno<{ estado: string }>(`SELECT estado FROM usuario WHERE correo = $1`, [correo])).estado;
const segundoAdmin = () =>
  usuarios.crear(
    { nombre: "Dueño Real", documento: "99887755", correo: "dueno@correo.co", rol: "ADMINISTRADOR", turno: "DIA", estado: "ACTIVO", contrasena: "propia1234" },
    ADMIN.id_usuario
  );

beforeEach(async () => {
  delete process.env.CUENTAS_PRUEBA;
  await reiniciarBase();
});
after(async () => {
  delete process.env.CUENTAS_PRUEBA;
  await cerrar();
});

describe("cuentas de prueba", () => {
  test("sin CUENTAS_PRUEBA no se muestran y se desactivan todas si hay otro administrador", async () => {
    assert.deepEqual(cuentasVisibles(), []);
    await segundoAdmin();
    const r = await retirarCuentasPrueba();
    assert.equal(r.desactivadas.length, 5);
    assert.equal(r.adminConservado, false);
    await fallaCon(auth.iniciarSesion("admin@parkway.test", "Admin123*"), 403);
    await fallaCon(auth.iniciarSesion("cliente1@parkway.test", "Cliente123*"), 403);
    assert.ok((await auth.iniciarSesion("dueno@correo.co", "propia1234")).token);
    assert.deepEqual((await retirarCuentasPrueba()).desactivadas, []);
  });

  test("el único administrador se conserva y las demás se desactivan", async () => {
    const r = await retirarCuentasPrueba();
    assert.equal(r.adminConservado, true);
    assert.equal(r.desactivadas.length, 4);
    assert.equal(await estado("admin@parkway.test"), "ACTIVO");
    assert.equal(await estado("operador1@parkway.test"), "INACTIVO");
  });

  test("una cuenta de ejemplo con contraseña propia no se toca", async () => {
    await segundoAdmin();
    await uno(`UPDATE usuario SET contrasena_hash = (SELECT contrasena_hash FROM usuario WHERE correo = 'dueno@correo.co') WHERE correo = 'admin@parkway.test'`);
    const r = await retirarCuentasPrueba();
    assert.ok(!r.desactivadas.includes("admin@parkway.test"));
    assert.equal(await estado("admin@parkway.test"), "ACTIVO");
  });

  test("con CUENTAS_PRUEBA=true se muestran y siguen activas", async () => {
    process.env.CUENTAS_PRUEBA = "true";
    assert.deepEqual(cuentasVisibles().map((c) => c.rol), ["Operador", "Administrador", "Cliente"]);
    assert.deepEqual((await retirarCuentasPrueba()).desactivadas, []);
    assert.ok((await auth.iniciarSesion("admin@parkway.test", "Admin123*")).token);
  });
});
