import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import { test } from "node:test";

/**
 * Firma de tokens. llaves.ts lee su configuración una sola vez, así que cada
 * caso corre en un proceso aparte con sus propias variables de entorno.
 */
const pem = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }) as string;

function correr(codigo: string, env: Record<string, string>): string {
  const previo = `const jwt=require("jsonwebtoken");const l=require("./src/distribuido/llaves.ts");`;
  return execFileSync(process.execPath, ["--import", "tsx", "-e", previo + codigo], {
    cwd: path.resolve(__dirname, ".."),
    env: { PATH: process.env.PATH ?? "", ...env },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}
const intentar = (token: string) => `try{l.verificarToken(${token},"compartido");console.log("aceptado")}catch{console.log("rechazado")}`;

test("con llave ES256, un token HS256 se rechaza aunque el secreto coincida", () => {
  assert.equal(correr(intentar(`jwt.sign({id_usuario:1,rol:"ADMINISTRADOR"},"compartido")`), { JWT_PRIVATE_KEY: pem }), "rechazado");
});

test("con llave ES256, los tokens propios valen y los de otra llave no", () => {
  assert.equal(correr(intentar(`l.firmarToken({id_usuario:1},"compartido","1h")`), { JWT_PRIVATE_KEY: pem }), "aceptado");
  const ajena = `require("crypto").generateKeyPairSync("ec",{namedCurve:"P-256"}).privateKey`;
  assert.equal(correr(intentar(`jwt.sign({id_usuario:1},${ajena},{algorithm:"ES256",keyid:l.jwks().keys[0].kid})`), { JWT_PRIVATE_KEY: pem }), "rechazado");
});

test("sin llave, HS256 funciona y no se aceptan tokens sin firma", () => {
  assert.equal(correr(intentar(`l.firmarToken({id_usuario:1},"compartido","1h")`), {}), "aceptado");
  assert.equal(correr(intentar(`jwt.sign({id_usuario:1},"",{algorithm:"none"})`), {}), "rechazado");
});

test("si el archivo de la llave no existe, falla en vez de volver a HS256", () => {
  assert.equal(
    correr(`try{l.usaFirmaAsimetrica();console.log("siguió")}catch{console.log("falló")}`, { JWT_PRIVATE_KEY_FILE: "/no/existe.pem" }),
    "falló"
  );
});

test("los secretos publicados en el repositorio se reconocen como inseguros", () => {
  const salida = correr(
    `console.log(JSON.stringify(["dev-secret","cambia-este-secreto","solo-para-tokens-antiguos","corto","una-clave-larga-y-propia"].map(s=>l.problemaDeFirma(s)===null)))`,
    {}
  );
  assert.deepEqual(JSON.parse(salida), [false, false, false, false, true]);
});

test("con llave ES256, el secreto del QR no depende de JWT_SECRET", () => {
  assert.equal(correr(`console.log(l.secretoInterno("a")===l.secretoInterno("b")&&l.secretoInterno("a").length===64)`, { JWT_PRIVATE_KEY: pem }), "true");
});
