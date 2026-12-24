import "./entorno";
import assert from "node:assert/strict";
import { createServer, Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { app } from "../../src/app";
import { pool } from "../../src/db/pool";
import { estadoSesion } from "../../src/repositories/usuarioRepository";
import * as auth from "../../src/services/authService";
import * as cliente from "../../src/services/clienteService";
import * as correccion from "../../src/services/correccionService";
import * as est from "../../src/services/estacionamientoService";
import { MAX_POR_ORIGEN } from "../../src/services/intentosService";
import { olvidarTopes } from "../../src/services/topeTarifarioService";
import * as usuarios from "../../src/services/usuarioService";
import { ADMIN, cerrar, CHAPINERO, CLIENTE1, CLIENTE2, fallaCon, OPERADOR1, reiniciarBase, uno, ZONA_T } from "./base";

before(reiniciarBase);
after(cerrar);

describe("Inicio de sesión: intentos fallidos", () => {
  it("bloquea la cuenta para ese origen, no para los demás", async () => {
    const correo = "cliente2@parkway.test";
    for (let i = 0; i < MAX_POR_ORIGEN; i++) await fallaCon(auth.iniciarSesion(correo, "mala", "203.0.113.7"), 401);
    await fallaCon(auth.iniciarSesion(correo, "Cliente123*", "203.0.113.7"), 429, /intentos/);
    await fallaCon(auth.iniciarSesion(correo.toUpperCase(), "Cliente123*", "203.0.113.7"), 429);
    assert.ok((await auth.iniciarSesion(correo, "Cliente123*", "198.51.100.4")).token);
    assert.ok((await auth.iniciarSesion("cliente1@parkway.test", "Cliente123*", "203.0.113.7")).token);
  });

  it("un ingreso correcto borra los fallos anteriores", async () => {
    const intentar = (clave: string) => auth.iniciarSesion("operador1@parkway.test", clave, "203.0.113.8");
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      for (let i = 0; i < MAX_POR_ORIGEN - 1; i++) await fallaCon(intentar("mala"), 401);
      assert.ok((await intentar("Operador123*")).token);
    }
  });
});

describe("Sesiones y administradores", () => {
  const datosDe = async (id: number) => {
    const u = await usuarios.obtener(id);
    return { nombre: u.nombre, documento: u.documento, correo: u.correo, telefono: u.telefono, rol: u.rol, turno: u.turno, estado: u.estado, sedes: u.sedes };
  };

  it("cambiar la contraseña de un usuario cierra sus sesiones; editar otro dato no", async () => {
    const id = OPERADOR1.id_usuario;
    await usuarios.actualizar(id, { ...(await datosDe(id)), telefono: "3001112233" }, ADMIN.id_usuario);
    assert.equal((await estadoSesion(id))!.sesiones_desde, null);
    await usuarios.actualizar(id, { ...(await datosDe(id)), contrasena: "Nueva12345*" }, ADMIN.id_usuario);
    const desde = (await estadoSesion(id))!.sesiones_desde!;
    assert.ok(Math.abs(Date.now() / 1000 - desde) < 5);
  });

  it("dos administradores que se inactivan a la vez: uno queda activo y no hay interbloqueo", async () => {
    const otro = await usuarios.crear(
      { nombre: "Segunda Admin", documento: "99887766", correo: "admin2@parkway.test", rol: "ADMINISTRADOR", turno: "DIA", estado: "ACTIVO", contrasena: "Admin12345*" },
      ADMIN.id_usuario
    );
    for (let i = 0; i < 5; i++) {
      const r = await Promise.allSettled([
        usuarios.cambiarEstado(ADMIN.id_usuario, "INACTIVO", otro.id_usuario),
        usuarios.cambiarEstado(otro.id_usuario, "INACTIVO", ADMIN.id_usuario),
      ]);
      assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
      const fallo = r.find((x) => x.status === "rejected") as PromiseRejectedResult;
      assert.equal(fallo.reason.status, 409, String(fallo.reason));
      await pool.query(`UPDATE usuario SET estado = 'ACTIVO' WHERE rol = 'ADMINISTRADOR'`);
    }
  });
});

describe("Concurrencia", () => {
  it("más salidas simultáneas que conexiones en el pool, con los topes sin caché", async () => {
    const placas = Array.from({ length: 14 }, (_, i) => `PLA${100 + i}`);
    const abiertos = [];
    for (const placa of placas) abiertos.push(await est.registrarIngreso({ placa, idTipo: 1, idParqueadero: CHAPINERO } as never, ADMIN));
    olvidarTopes();
    const r = await Promise.allSettled(abiertos.map((a) => est.registrarSalida(a.id_registro, ADMIN, { metodo: "EFECTIVO" })));
    assert.deepEqual(r.filter((x) => x.status === "rejected").map((x) => (x as PromiseRejectedResult).reason.message), []);
    const { pagos } = await uno<{ pagos: number }>(`SELECT count(*)::int AS pagos FROM pago WHERE estado = 'APROBADO' AND id_registro = ANY($1::int[])`, [abiertos.map((a) => a.id_registro)]);
    assert.equal(pagos, placas.length);
  });

  it("la misma placa reservada varias veces a la vez queda con una sola reserva", async () => {
    const r = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => cliente.reservar(CLIENTE1, { placa: "ABC123", idParqueadero: i % 2 ? ZONA_T : CHAPINERO })));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    for (const x of r) if (x.status === "rejected") assert.equal(x.reason.status ?? 409, 409);
  });

  it("la base rechaza una segunda reserva activa de la misma placa o del mismo espacio, aunque se escriba por SQL", async () => {
    const r = await uno<{ id_espacio: number; placa: string }>(`SELECT id_espacio, placa FROM reserva WHERE estado = 'ACTIVA' LIMIT 1`);
    const insertar = (espacio: number, placa: string) =>
      pool.query(`INSERT INTO reserva (id_cliente, id_espacio, placa, fecha_inicio, fecha_fin) VALUES ($1, $2, $3, now(), now() + interval '5 min')`, [CLIENTE1, espacio, placa]);
    await assert.rejects(insertar(r.id_espacio, "XYZ78D"), { constraint: "ux_reserva_activa_por_espacio" });
    await assert.rejects(insertar(r.id_espacio + 1, r.placa), { constraint: "ux_reserva_activa_por_placa" });
  });
});

describe("Reclamo con el comprobante de otra persona", () => {
  it("no muestra la placa completa", async () => {
    const a = await est.registrarIngreso({ placa: "QWE987", idTipo: 1, idParqueadero: CHAPINERO } as never, ADMIN);
    const salida = await est.registrarSalida(a.id_registro, ADMIN, { metodo: "EFECTIVO" });
    const reclamo = await correccion.crearReclamo(CLIENTE2, { comprobante: salida.comprobante, motivo: "Prueba de un comprobante ajeno" });
    assert.equal(reclamo.placa, "QW•••7");
    const [mio] = await correccion.misReclamos(CLIENTE2);
    assert.equal(mio.placa, "QW•••7");
    assert.equal("id_dueno" in mio, false);
    // El administrador, que debe resolverlo, sí la ve.
    assert.equal((await correccion.listarReclamos("PENDIENTE"))[0].placa, "QWE987");
  });
});

describe("Respuestas HTTP", () => {
  let server: Server;
  let base: string;
  before(async () => {
    server = createServer(app);
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => {
    server.closeAllConnections();
    server.close();
  });

  it("un JSON mal formado es 400, no un error del servidor", async () => {
    const r = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{mal" });
    assert.equal(r.status, 400);
    assert.match((await r.json()).error, /JSON/);
  });

  it("envía cabeceras de seguridad y no dice con qué está hecho", async () => {
    const r = await fetch(`${base}/api/health`);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("x-powered-by"), null);
  });

  it("cada ruta de personal o de administrador rechaza a quien no tiene el rol", async () => {
    const { token } = await auth.iniciarSesion("cliente1@parkway.test", "Cliente123*", "192.0.2.1");
    const rutas = [
      "/api/admin/usuarios", "/api/admin/bitacora", "/api/admin/pagos", "/api/admin/reclamos", "/api/admin/reportes/ingresos",
      "/api/estacionamiento/activos?idParqueadero=1", "/api/estacionamiento/historial?idParqueadero=1", "/api/estacionamiento/reservas?idParqueadero=1",
      "/api/topes-tarifarios/revision",
    ];
    for (const ruta of rutas) {
      assert.equal((await fetch(base + ruta)).status, 401, ruta);
      assert.equal((await fetch(base + ruta, { headers: { authorization: `Bearer ${token}` } })).status, 403, ruta);
    }
  });
});
