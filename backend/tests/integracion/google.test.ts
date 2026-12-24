import "./entorno";
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { ADMIN, cerrar, fallaCon, reiniciarBase, uno } from "./base";
import fs from "fs";
import path from "path";
import { Server } from "http";
import { AddressInfo } from "net";
import { app } from "../../src/app";
import { pool } from "../../src/db/pool";
import * as auth from "../../src/services/authService";
import * as usuarios from "../../src/services/usuarioService";
import { Correo, usarEnvioDePrueba } from "../../src/services/mensajeriaService";
import { solicitar } from "../../src/services/recuperacionService";
import { usarLlavesDePrueba } from "../../src/services/googleService";

/**
 * Inicio de sesión con Google. Las llaves de Google se reemplazan por un par
 * RSA propio: el token se firma como lo haría Google y el servidor lo
 * verifica con la misma lógica (firma, emisor, audiencia, vencimiento).
 */
const CLIENT_ID = "parkway-pruebas.apps.googleusercontent.com";
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const otra = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });

function credencial(datos: Record<string, unknown>, opciones: { llave?: crypto.KeyObject; aud?: string; iss?: string; vence?: number } = {}) {
  return jwt.sign(
    { email_verified: true, ...datos },
    opciones.llave ?? privateKey,
    { algorithm: "RS256", keyid: "k1", audience: opciones.aud ?? CLIENT_ID, issuer: opciones.iss ?? "https://accounts.google.com", expiresIn: opciones.vence ?? 300 }
  );
}

before(async () => {
  process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
  usarLlavesDePrueba(new Map([["k1", publicKey]]));
  await reiniciarBase();
});
after(async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  await cerrar();
});

describe("inicio de sesión con Google", () => {
  test("una cuenta existente entra con su rol y queda vinculada", async () => {
    const r = await auth.ingresarConGoogle({ credencial: credencial({ sub: "g-admin", email: "ADMIN@parkway.test", name: "Admin" }) });
    assert.equal(r.usuario.rol, "ADMINISTRADOR");
    const u = await uno<{ google_sub: string }>(`SELECT google_sub FROM usuario WHERE correo = 'admin@parkway.test'`);
    assert.equal(u.google_sub, "g-admin");
    // Otra cuenta de Google con el mismo correo no puede entrar.
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial({ sub: "g-otro", email: "admin@parkway.test" }) }), 401);
  });

  test("una cuenta nueva pide la autorización de datos y luego se crea como cliente", async () => {
    const c = credencial({ sub: "g-nuevo", email: "nueva@gmail.com", name: "Ana Nueva" });
    await fallaCon(auth.ingresarConGoogle({ credencial: c }), 409);
    const r = await auth.ingresarConGoogle({ credencial: c, aceptaTratamiento: true, aceptaComunicaciones: true });
    assert.deepEqual([r.usuario.rol, r.usuario.nombre, r.usuario.correo], ["CLIENTE", "Ana Nueva", "nueva@gmail.com"]);
    const autorizaciones = await uno<{ n: number }>(
      `SELECT count(*)::int AS n FROM consentimiento_datos WHERE id_usuario = $1 AND otorgado`,
      [r.usuario.id_usuario]
    );
    assert.equal(autorizaciones.n, 2);
    // La segunda vez entra directo, sin pedir de nuevo la autorización.
    const otra = await auth.ingresarConGoogle({ credencial: c });
    assert.equal(otra.usuario.id_usuario, r.usuario.id_usuario);
    // La cuenta creada con Google no tiene una contraseña con la que se pueda entrar.
    await fallaCon(auth.iniciarSesion("nueva@gmail.com", ""), 400);
  });

  test("rechaza tokens que no firmó Google, de otra app, vencidos o sin correo verificado", async () => {
    const base = { sub: "g-x", email: "x@gmail.com" };
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial(base, { llave: otra.privateKey }) }), 401);
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial(base, { aud: "otra-app.apps.googleusercontent.com" }) }), 401);
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial(base, { iss: "https://evil.example" }) }), 401);
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial(base, { vence: -10 }) }), 401);
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial({ ...base, email_verified: false }) }), 401);
    await fallaCon(auth.ingresarConGoogle({ credencial: "no-es-un-token" }), 400);
  });

  test("sin GOOGLE_CLIENT_ID el inicio con Google está apagado", async () => {
    const id = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    assert.equal(auth.configuracionGoogle().clientId, null);
    await fallaCon(auth.ingresarConGoogle({ credencial: credencial({ sub: "g", email: "g@gmail.com" }) }), 404);
    process.env.GOOGLE_CLIENT_ID = id;
  });
});

describe("cuentas nuevas y correos sin verificar", () => {
  let servidor: Server;
  let n = 0;
  before(() => void (servidor = app.listen(0)));
  after(() => void servidor.close());

  const persona = () => {
    n += 1;
    return { nombre: "Ana Pérez", documento: String(1020304000 + n), correo: `ana${n}@correo.co`, contrasena: "clave1234", aceptaTratamiento: true };
  };
  /** Cuenta con contraseña como las creadas antes de exigir Google. */
  const cuentaAnterior = async (d: ReturnType<typeof persona>) => {
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      return await auth.registrarCliente(d);
    } finally {
      process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
    }
  };
  const google = (d: { correo: string }) => auth.ingresarConGoogle({ credencial: credencial({ sub: `g-${d.correo}`, email: d.correo, name: "Dueña" }) });
  const verificado = async (correo: string) =>
    (await uno<{ v: boolean }>(`SELECT correo_verificado IS NOT NULL AS v FROM usuario WHERE correo = $1`, [correo])).v;
  const yo = async (token: string) =>
    (await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/auth/me`, { headers: { authorization: `Bearer ${token}` } })).status;
  const segundo = () => new Promise((ok) => setTimeout(ok, 1100)); // el "iat" de los tokens va en segundos

  test("con Google configurado no se crean cuentas con contraseña", async () => {
    const d = persona();
    await fallaCon(auth.registrarCliente(d), 403, /Google/);
    assert.equal(await uno(`SELECT 1 FROM usuario WHERE correo = $1`, [d.correo]), undefined);
  });

  test("quien creó la cuenta con un correo ajeno pierde el acceso cuando entra el dueño", async () => {
    const d = persona();
    const intruso = await cuentaAnterior(d);
    assert.equal(await verificado(d.correo), false);
    assert.equal(await yo(intruso.token), 200);
    await segundo();
    const duena = await google(d);
    assert.equal(await yo(duena.token), 200);
    assert.equal(await yo(intruso.token), 401);
    await fallaCon(auth.iniciarSesion(d.correo, d.contrasena), 401);
    assert.equal(await verificado(d.correo), true);
    // La segunda vez no se cierra nada.
    await segundo();
    await google(d);
    assert.equal(await yo(duena.token), 200);
  });

  test("una cuenta anterior sigue entrando con su contraseña mientras no use Google", async () => {
    const d = persona();
    await cuentaAnterior(d);
    await auth.iniciarSesion(d.correo, d.contrasena);
  });

  test("recuperar la contraseña verifica el correo, y Google ya no la retira", async () => {
    const d = persona();
    await cuentaAnterior(d);
    const enviados: Correo[] = [];
    usarEnvioDePrueba(async (m) => void enviados.push(m));
    try {
      const { solicitud } = await solicitar({ correo: d.correo });
      await auth.restablecerContrasena({ solicitud, codigo: /\b\d{6}\b/.exec(enviados[0].texto)![0], contrasena: "nueva5678" });
    } finally {
      usarEnvioDePrueba(null);
    }
    assert.equal(await verificado(d.correo), true);
    await google(d);
    await auth.iniciarSesion(d.correo, "nueva5678");
  });

  test("las cuentas del personal y las que crea un administrador conservan la contraseña", async () => {
    await google({ correo: "operador1@parkway.test" });
    await auth.iniciarSesion("operador1@parkway.test", "Operador123*");
    const d = persona();
    await usuarios.crear({ ...d, rol: "CLIENTE", estado: "ACTIVO" }, ADMIN.id_usuario);
    await google(d);
    await auth.iniciarSesion(d.correo, d.contrasena);
  });

  test("la migración se puede repetir y no verifica a los clientes", async () => {
    const d = persona();
    await cuentaAnterior(d);
    await pool.query(fs.readFileSync(path.resolve(__dirname, "../../../database/migracion_verificacion.sql"), "utf8"));
    assert.deepEqual([await verificado(d.correo), await verificado("admin@parkway.test")], [false, true]);
  });
});
