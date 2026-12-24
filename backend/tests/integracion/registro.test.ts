import "./entorno";
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Server } from "http";
import { AddressInfo } from "net";
import jwt from "jsonwebtoken";
import { ADMIN, cerrar, fallaCon, reiniciarBase, uno } from "./base";
import { app } from "../../src/app";
import { pool } from "../../src/db/pool";
import * as auth from "../../src/services/authService";
import * as usuarios from "../../src/services/usuarioService";
import { usarLlavesDePrueba } from "../../src/services/googleService";
import { Correo, usarEnvioDePrueba } from "../../src/services/mensajeriaService";
import { MAX_INTENTOS, MAX_POR_ORIGEN } from "../../src/services/registroService";
import { limpiar } from "../../src/repositories/registroPendienteRepository";

const enviados: Correo[] = [];
let servidor: Server;
let url = "";
let n = 0;

/** Datos nuevos en cada llamada, para que las pruebas no dependan entre sí. */
const persona = (cambios: Record<string, unknown> = {}) => {
  n += 1;
  return {
    nombre: "Ana Pérez", documento: String(1020304000 + n), correo: `ana${n}@correo.co`, contrasena: "clave1234",
    aceptaTratamiento: true, aceptaComunicaciones: true, verificacionCorreo: true, ...cambios,
  };
};
type Solicitud = { solicitud: string };
const pedir = async (d: Record<string, unknown>, ip?: string) => (await auth.registrarCliente(d, ip)) as unknown as Solicitud;
const ultimoCodigo = () => /\b\d{6}\b/.exec(enviados.at(-1)?.texto ?? "")![0];
const otro = (codigo: string) => (codigo === "000000" ? "000001" : "000000");
const cuenta = (correo: string) => uno<{ id_usuario: number; verificado: boolean } | undefined>(
  `SELECT id_usuario, correo_verificado IS NOT NULL AS verificado FROM usuario WHERE correo = $1`, [correo]);
const yo = async (token: string) => (await fetch(`${url}/api/auth/me`, { headers: { authorization: `Bearer ${token}` } })).status;

const CLIENT_ID = "parkway-pruebas.apps.googleusercontent.com";
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const google = (correo: string, sub: string) =>
  auth.ingresarConGoogle({
    aceptaTratamiento: true,
    credencial: jwt.sign({ sub, email: correo, name: "Dueña", email_verified: true }, privateKey, {
      algorithm: "RS256", keyid: "k1", audience: CLIENT_ID, issuer: "https://accounts.google.com", expiresIn: 300,
    }),
  });

before(async () => {
  process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
  usarLlavesDePrueba(new Map([["k1", publicKey]]));
  await reiniciarBase();
  servidor = app.listen(0);
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  usarEnvioDePrueba(async (m) => void enviados.push(m));
  enviados.length = 0;
  await uno(`DELETE FROM registro_pendiente`);
});
after(async () => {
  usarEnvioDePrueba(null);
  delete process.env.GOOGLE_CLIENT_ID;
  servidor.close();
  await cerrar();
});

describe("verificación del correo al crear la cuenta", () => {
  test("la cuenta solo existe después de confirmar el código", async () => {
    const d = persona();
    const { solicitud } = await pedir({ ...d, correo: d.correo.toUpperCase() });
    assert.equal(enviados[0].destino, d.correo);
    assert.ok(!enviados[0].texto.includes("Ana"));
    assert.equal(await cuenta(d.correo), undefined);
    await fallaCon(auth.iniciarSesion(d.correo, d.contrasena), 401);

    const r = await auth.confirmarRegistro({ solicitud, codigo: ultimoCodigo() });
    assert.deepEqual([r.usuario.correo, r.usuario.rol], [d.correo, "CLIENTE"]);
    assert.equal(await yo(r.token), 200);
    assert.equal((await cuenta(d.correo))!.verificado, true);
    await auth.iniciarSesion(d.correo, d.contrasena);
    const a = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM consentimiento_datos WHERE id_usuario = $1 AND otorgado`, [r.usuario.id_usuario]);
    assert.equal(a.n, 2);
    // El código sirve una sola vez y los datos ya no están.
    await fallaCon(auth.confirmarRegistro({ solicitud, codigo: ultimoCodigo() }), 400);
    assert.equal((await uno<{ datos: unknown }>(`SELECT datos FROM registro_pendiente`)).datos, null);
  });

  test("por la API: 202 con la solicitud y 201 con la sesión", async () => {
    const enviar = (ruta: string, cuerpo: unknown) =>
      fetch(`${url}/api/auth/${ruta}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    const r = await enviar("registro", persona());
    assert.equal(r.status, 202);
    const { solicitud } = (await r.json()) as Solicitud;
    const c = await enviar("registro/confirmar", { solicitud, codigo: ultimoCodigo() });
    assert.equal(c.status, 201);
    assert.ok(((await c.json()) as { token: string }).token);
  });

  test("una app anterior no crea cuentas sin verificar: recibe un mensaje claro", async () => {
    const d = persona({ verificacionCorreo: undefined });
    await fallaCon(auth.registrarCliente(d), 409, /Actualice la app/);
    assert.equal(await cuenta(d.correo), undefined);
    assert.equal(enviados.length, 0);
  });

  test("un correo o un documento con cuenta se rechazan sin enviar nada", async () => {
    await fallaCon(auth.registrarCliente(persona({ correo: "cliente1@parkway.test" })), 409, /correo/);
    const { documento } = await uno<{ documento: string }>(`SELECT documento FROM usuario WHERE correo = 'cliente1@parkway.test'`);
    await fallaCon(auth.registrarCliente(persona({ documento })), 409, /documento/);
    assert.equal(enviados.length, 0);
  });

  test("dos personas con el mismo documento a la vez: solo se crea una", async () => {
    const a = persona();
    const b = persona({ documento: a.documento });
    const sa = await pedir(a);
    const ca = ultimoCodigo();
    const sb = await pedir(b);
    const cb = ultimoCodigo();
    await auth.confirmarRegistro({ solicitud: sb.solicitud, codigo: cb });
    await fallaCon(auth.confirmarRegistro({ solicitud: sa.solicitud, codigo: ca }), 409);
    assert.equal(await cuenta(a.correo), undefined);
  });

  test("confirmar dos veces a la vez crea una sola cuenta", async () => {
    const d = persona();
    const { solicitud } = await pedir(d);
    const codigo = ultimoCodigo();
    const r = await Promise.allSettled([1, 2, 3].map(() => auth.confirmarRegistro({ solicitud, codigo })));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  });

  test("límites: intentos, vencimiento, espera, por correo y por origen", async () => {
    const d = persona();
    const { solicitud } = await pedir(d);
    const codigo = ultimoCodigo();
    await fallaCon(auth.registrarCliente(d), 429, /Espere/);
    for (let i = 0; i < MAX_INTENTOS; i++) await fallaCon(auth.confirmarRegistro({ solicitud, codigo: otro(codigo) }), 400);
    await fallaCon(auth.confirmarRegistro({ solicitud, codigo }), 400);

    await uno(`UPDATE registro_pendiente SET fecha_creacion = fecha_creacion - interval '2 minutes'`);
    const nueva = await pedir(d);
    await uno(`UPDATE registro_pendiente SET vence = now() - interval '1 second'`);
    await fallaCon(auth.confirmarRegistro({ solicitud: nueva.solicitud, codigo: ultimoCodigo() }), 400);

    for (let i = 0; i < 3; i++) {
      await uno(`UPDATE registro_pendiente SET fecha_creacion = fecha_creacion - interval '2 minutes'`);
      await pedir(d);
    }
    await uno(`UPDATE registro_pendiente SET fecha_creacion = fecha_creacion - interval '2 minutes'`);
    await fallaCon(auth.registrarCliente(d), 429, /demasiados/);

    for (let i = 0; i < MAX_POR_ORIGEN; i++) await pedir(persona(), "203.0.113.7");
    await fallaCon(auth.registrarCliente(persona(), "203.0.113.7"), 429, /demasiados/);
    await pedir(persona(), "203.0.113.8");
  });

  test("si el correo no se puede enviar lo dice y deja intentar de nuevo", async () => {
    const d = persona();
    usarEnvioDePrueba(async () => { throw new Error("Brevo respondió 500"); });
    await fallaCon(auth.registrarCliente(d), 503);
    usarEnvioDePrueba(async (m) => void enviados.push(m));
    await pedir(d);
    assert.equal(enviados.length, 1);
  });

  test("la base no guarda la contraseña ni el código, y borra los datos al vencer", async () => {
    const d = persona();
    await pedir(d);
    const leer = async () => (await uno<{ fila: string }>(`SELECT r::text AS fila FROM registro_pendiente r`)).fila;
    const fila = await leer();
    assert.ok(!fila.includes(d.contrasena) && !fila.includes(`,${ultimoCodigo()},`));
    await uno(`UPDATE registro_pendiente SET vence = now() - interval '1 second'`);
    await limpiar();
    assert.ok(!(await leer()).includes(d.correo));
    await uno(`UPDATE registro_pendiente SET fecha_creacion = now() - interval '2 days'`);
    await limpiar();
    assert.equal(await uno(`SELECT 1 FROM registro_pendiente`), undefined);
  });
});

describe("cuentas con el correo sin verificar y Google", () => {
  const sinEnvio = async (d: Record<string, unknown>) => {
    usarEnvioDePrueba(null);
    return (await auth.registrarCliente(d)) as { token: string };
  };

  test("quien creó la cuenta con un correo ajeno pierde el acceso cuando entra el dueño", async () => {
    const d = persona();
    const intruso = await sinEnvio(d);
    assert.equal((await cuenta(d.correo))!.verificado, false);
    // La sesión del intruso es anterior al segundo en que entra el dueño.
    await new Promise((ok) => setTimeout(ok, 1100));
    const duena = await google(d.correo, `g-${d.documento}`);
    assert.equal(await yo(duena.token), 200);
    assert.equal(await yo(intruso.token), 401);
    await fallaCon(auth.iniciarSesion(d.correo, d.contrasena), 401);
    assert.equal((await cuenta(d.correo))!.verificado, true);
  });

  test("una cuenta verificada conserva la contraseña y las sesiones al vincularse", async () => {
    const d = persona();
    const { solicitud } = await pedir(d);
    const propia = await auth.confirmarRegistro({ solicitud, codigo: ultimoCodigo() });
    await new Promise((ok) => setTimeout(ok, 1100));
    await google(d.correo, `g-${d.documento}`);
    assert.equal(await yo(propia.token), 200);
    await auth.iniciarSesion(d.correo, d.contrasena);
  });

  test("la recuperación de contraseña verifica el correo", async () => {
    const d = persona();
    await sinEnvio(d);
    usarEnvioDePrueba(async (m) => void enviados.push(m));
    const { solicitar } = await import("../../src/services/recuperacionService");
    const { solicitud } = await solicitar({ correo: d.correo });
    await auth.restablecerContrasena({ solicitud, codigo: ultimoCodigo(), contrasena: "nueva5678" });
    assert.equal((await cuenta(d.correo))!.verificado, true);
  });

  test("las cuentas del personal y las que crea un administrador no pierden la contraseña", async () => {
    await google("operador1@parkway.test", "g-op");
    await auth.iniciarSesion("operador1@parkway.test", "Operador123*");
    const d = persona();
    await usuarios.crear({ ...d, rol: "CLIENTE", estado: "ACTIVO" }, ADMIN.id_usuario);
    await google(d.correo, `g-${d.documento}`);
    await auth.iniciarSesion(d.correo, d.contrasena);
  });

  test("la migración se puede repetir y no verifica a los clientes", async () => {
    const d = persona();
    await sinEnvio(d);
    await pool.query(fs.readFileSync(path.resolve(__dirname, "../../../database/migracion_verificacion.sql"), "utf8"));
    assert.equal((await cuenta(d.correo))!.verificado, false);
    assert.equal((await cuenta("admin@parkway.test"))!.verificado, true);
  });
});
