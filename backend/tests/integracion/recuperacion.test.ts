import "./entorno";
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { Server } from "http";
import { AddressInfo } from "net";
import { cerrar, fallaCon, reiniciarBase, uno } from "./base";
import { app } from "../../src/app";
import * as auth from "../../src/services/authService";
import { Mensaje, usarEnvioDePrueba } from "../../src/services/mensajeriaService";
import { MAX_INTENTOS, solicitar } from "../../src/services/recuperacionService";

const enviados: Mensaje[] = [];
let servidor: Server;
let url = "";

const ANA = { nombre: "Ana Pérez", documento: "1020304050", correo: "ana@correo.co", telefono: "+57 300 123 4567", contrasena: "clave1234", aceptaTratamiento: true };
const ultimoCodigo = () => /\b\d{6}\b/.exec(enviados.at(-1)?.texto ?? "")![0];
const otro = (codigo: string) => (codigo === "000000" ? "000001" : "000000");
const porCorreo = (contacto = ANA.correo) => solicitar({ canal: "CORREO", contacto });
const yo = (token: string) => fetch(`${url}/api/auth/me`, { headers: { authorization: `Bearer ${token}` } });

before(async () => {
  await reiniciarBase();
  await auth.registrarCliente(ANA);
  servidor = app.listen(0);
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  usarEnvioDePrueba(async (m) => void enviados.push(m));
  enviados.length = 0;
  await uno(`DELETE FROM recuperacion_contrasena`);
});
after(async () => {
  usarEnvioDePrueba(null);
  servidor.close();
  await cerrar();
});

describe("recuperación de contraseña", () => {
  test("por correo: cambia la contraseña, inicia sesión y queda en la bitácora", async () => {
    const { solicitud } = await porCorreo("ANA@correo.co");
    assert.equal(enviados[0].destino, "ana@correo.co");
    const r = await auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "nueva5678" });
    assert.equal(r.usuario.correo, ANA.correo);
    assert.equal((await yo(r.token)).status, 200);
    await fallaCon(auth.iniciarSesion(ANA.correo, ANA.contrasena), 401);
    await auth.iniciarSesion(ANA.correo, "nueva5678");
    const b = await uno<{ estado: string }>(`SELECT estado FROM transaccion WHERE tipo_operacion = 'RECUPERAR_CONTRASENA' ORDER BY id_transaccion DESC LIMIT 1`);
    assert.equal(b.estado, "CONFIRMADA");
    // El código sirve una sola vez.
    await fallaCon(auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "otra56789" }), 400);
  });

  test("por celular, aunque esté guardado en otro formato", async () => {
    const { solicitud } = await solicitar({ canal: "CELULAR", contacto: "300-123-4567" });
    assert.deepEqual([enviados[0].canal, enviados[0].destino], ["CELULAR", "3001234567"]);
    assert.ok(enviados[0].texto.length <= 160);
    await auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "celular123" });
    await auth.iniciarSesion(ANA.correo, "celular123");
  });

  test("cierra las sesiones que estaban abiertas", async () => {
    const { token } = await auth.iniciarSesion("cliente1@parkway.test", "Cliente123*");
    assert.equal((await yo(token)).status, 200);
    await uno(`UPDATE usuario SET sesiones_desde = now() + interval '5 seconds' WHERE correo = 'cliente1@parkway.test'`);
    assert.equal((await yo(token)).status, 401);
    const { solicitud } = await porCorreo();
    await auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "clave1234" });
    const u = await uno<{ ok: boolean }>(`SELECT sesiones_desde > now() - interval '10 seconds' AS ok FROM usuario WHERE correo = $1`, [ANA.correo]);
    assert.equal(u.ok, true);
  });

  test("responde igual si la cuenta no existe, sin enviar nada y con los mismos límites", async () => {
    const r = await porCorreo("nadie@correo.co");
    assert.deepEqual(Object.keys(r).sort(), Object.keys(await porCorreo()).sort());
    assert.deepEqual(enviados.map((m) => m.destino), [ANA.correo]);
    await fallaCon(porCorreo("nadie@correo.co"), 429);
    await fallaCon(porCorreo(), 429);
    await fallaCon(auth.restablecerContrasena({ solicitud: r.solicitud, codigo: "123456", contrasena: "nueva5678" }), 400);
  });

  test("dos solicitudes simultáneas envían un solo código", async () => {
    const r = await Promise.allSettled([porCorreo(), porCorreo(), porCorreo()]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal(enviados.length, 1);
  });

  test("máximo cinco códigos por hora", async () => {
    for (let i = 0; i < 5; i++) {
      await porCorreo();
      await uno(`UPDATE recuperacion_contrasena SET fecha_creacion = fecha_creacion - interval '2 minutes'`);
    }
    await fallaCon(porCorreo(), 429, /demasiados/);
  });

  test("después de cinco intentos fallidos el código correcto ya no sirve", async () => {
    const { solicitud } = await porCorreo();
    const codigo = ultimoCodigo();
    for (let i = 0; i < MAX_INTENTOS; i++) {
      await fallaCon(auth.restablecerContrasena({ solicitud, codigo: otro(codigo), contrasena: "nueva5678" }), 400);
    }
    await fallaCon(auth.restablecerContrasena({ solicitud, codigo, contrasena: "nueva5678" }), 400);
  });

  test("un código vencido no sirve", async () => {
    const { solicitud } = await porCorreo();
    await uno(`UPDATE recuperacion_contrasena SET vence = now() - interval '1 second'`);
    await fallaCon(auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "nueva5678" }), 400);
  });

  test("no envía a cuentas inactivas ni a un celular compartido por dos cuentas", async () => {
    await auth.registrarCliente({ ...ANA, documento: "1020304051", correo: "luis@correo.co", telefono: "3001234567" });
    await solicitar({ canal: "CELULAR", contacto: "3001234567" });
    await uno(`UPDATE usuario SET estado = 'INACTIVO' WHERE correo = 'luis@correo.co'`);
    await porCorreo("luis@correo.co");
    assert.equal(enviados.length, 0);
  });

  test("la base no guarda el código ni el contacto en texto", async () => {
    await porCorreo();
    const { fila } = await uno<{ fila: string }>(`SELECT r::text AS fila FROM recuperacion_contrasena r`);
    assert.ok(!fila.includes(ANA.correo) && !fila.includes(`,${ultimoCodigo()},`));
  });

  test("sin configurar Brevo está apagada, y con Brevo envía al canal correcto", async () => {
    usarEnvioDePrueba(null);
    const leer = async () => (await fetch(`${url}/api/auth/recuperacion/configuracion`)).json();
    assert.deepEqual(await leer(), { correo: false, celular: false });
    await fallaCon(porCorreo(), 404);
    Object.assign(process.env, { BREVO_API_KEY: "llave", CORREO_REMITENTE: "hola@parkway.co" });
    const original = globalThis.fetch;
    try {
      assert.deepEqual(await leer(), { correo: true, celular: false });
      const llamadas: { url: string; cuerpo: any }[] = [];
      globalThis.fetch = (async (u: string, o: RequestInit) => {
        llamadas.push({ url: u, cuerpo: JSON.parse(String(o.body)) });
        return new Response("{}", { status: 201 });
      }) as typeof fetch;
      await porCorreo();
      process.env.SMS_REMITENTE = "Parkway";
      await uno(`UPDATE usuario SET telefono = NULL WHERE correo = 'luis@correo.co'`);
      await solicitar({ canal: "CELULAR", contacto: "3001234567" });
      assert.deepEqual(llamadas.map((l) => l.url), ["https://api.brevo.com/v3/smtp/email", "https://api.brevo.com/v3/transactionalSMS/send"]);
      assert.equal(llamadas[0].cuerpo.to[0].email, ANA.correo);
      assert.equal(llamadas[1].cuerpo.recipient, "573001234567");
    } finally {
      globalThis.fetch = original;
      for (const v of ["BREVO_API_KEY", "CORREO_REMITENTE", "SMS_REMITENTE"]) delete process.env[v];
    }
  });
});
