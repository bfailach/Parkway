import { useEffect, useState } from "react";
import { api, onSesionExpirada, Parqueadero, sesion, TipoVehiculo, Usuario } from "./lib/api";
import { tokenDeQr, useRuta } from "./lib/ruta";
import { EntradaQr } from "./pages/cliente/EntradaQr";
import { esAppNativa } from "./lib/plataforma";
import { Abriendo, Bienvenida } from "./pages/Bienvenida";
import { Portada } from "./pages/Portada";
import { Login } from "./pages/Login";
import { Disponibilidad } from "./pages/Disponibilidad";
import { Ingreso } from "./pages/Ingreso";
import { Activos } from "./pages/Activos";
import { Historial } from "./pages/Historial";
import { Reservas } from "./pages/Reservas";
import { Bitacora } from "./pages/Bitacora";
import { MiParqueo } from "./pages/cliente/MiParqueo";
import { MisVehiculos } from "./pages/cliente/MisVehiculos";
import { MiHistorial } from "./pages/cliente/MiHistorial";
import { BarraInferior, BarraSuperior, MenuLateral, Seccion, Vista } from "./components/Navegacion";
import { PANTALLA_CON_MENU, useConsultaCss } from "./lib/usePantalla";
import { Sedes } from "./pages/admin/Sedes";
import { RedNeuronal } from "./pages/admin/RedNeuronal";
import { Usuarios } from "./pages/admin/Usuarios";
import { Reportes } from "./pages/admin/Reportes";
import { Pagos } from "./pages/admin/Pagos";
import { Notificaciones } from "./pages/cliente/Notificaciones";
import { Notificador } from "./components/Notificador";
import { AvisosOperador } from "./components/AvisosOperador";
import { BannerAutorizacion } from "./components/BannerAutorizacion";

const VISTAS_PERSONAL: Seccion[] = [
  { id: "disponibilidad", nombre: "Disponibilidad" },
  { id: "ingreso", nombre: "Registrar ingreso" },
  { id: "activos", nombre: "En el parqueadero" },
  { id: "reservas", nombre: "Reservas" },
  { id: "historial", nombre: "Historial" },
];

const VISTAS_ADMIN: Seccion[] = [
  ...VISTAS_PERSONAL,
  { id: "sedes", nombre: "Sedes" },
  { id: "pagos", nombre: "Pagos" },
  { id: "usuarios", nombre: "Usuarios" },
  { id: "reportes", nombre: "Reportes" },
  { id: "bitacora", nombre: "Bitácora" },
  { id: "red", nombre: "Red neuronal" },
];

const CON_3D: Vista[] = ["disponibilidad", "mi-parqueo"];

const VISTAS_CLIENTE: Seccion[] = [
  { id: "mi-parqueo", nombre: "Mi parqueo" },
  { id: "mis-vehiculos", nombre: "Mis vehículos" },
  { id: "disponibilidad", nombre: "Cupos por sede" },
  { id: "mi-historial", nombre: "Mi historial" },
  { id: "notificaciones", nombre: "Notificaciones" },
];

export default function App() {
  const [ruta, ir] = useRuta();
  const conMenu = useConsultaCss(PANTALLA_CON_MENU);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [verificando, setVerificando] = useState(!!sesion.token());
  const [sedes, setSedes] = useState<Parqueadero[]>([]);
  const [tipos, setTipos] = useState<TipoVehiculo[]>([]);
  const [idSede, setIdSede] = useState<number | null>(null);
  const [vista, setVista] = useState<Vista>("disponibilidad");
  const [precarga, setPrecarga] = useState<{ placa: string; idTipo: number } | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [versionSedes, setVersionSedes] = useState(0);
  const [visitadas, setVisitadas] = useState<Vista[]>([]);
  // Entrada con QR: el token del enlace escaneado se conserva mientras el cliente inicia sesión.
  const [qrPendiente, setQrPendiente] = useState<string | null>(() => tokenDeQr() ?? sessionStorage.getItem("parkway.qr"));
  useEffect(() => {
    const t = tokenDeQr();
    if (t) {
      setQrPendiente(t);
      sessionStorage.setItem("parkway.qr", t);
    }
  }, [ruta]);
  const terminarQr = () => {
    sessionStorage.removeItem("parkway.qr");
    setQrPendiente(null);
    setVista("mi-parqueo");
    ir("panel");
  };

  useEffect(() => {
    onSesionExpirada(() => {
      sesion.borrar();
      setUsuario(null);
    });
    if (sesion.token()) {
      api
        .me()
        .then((u) => {
          setUsuario(u);
          setVista(u.rol === "CLIENTE" ? "mi-parqueo" : "ingreso");
        })
        .catch(() => sesion.borrar())
        .finally(() => setVerificando(false));
    }
  }, []);

  useEffect(() => {
    if (!usuario) return;
    // El personal solo ve las sedes que tiene asignadas.
    Promise.all([usuario.rol === "CLIENTE" ? api.parqueaderos() : api.misSedes(), api.tiposVehiculo()])
      .then(([s, t]) => {
        setSedes(s);
        setTipos(t);
        setIdSede((actual) => (actual && s.some((x) => x.id_parqueadero === actual) ? actual : s[0]?.id_parqueadero ?? null));
        setErrorCarga(null);
      })
      .catch((e) => setErrorCarga(e.message));
  }, [usuario, versionSedes]);

  // La app de Android no tiene portada: con la sesión abierta va directo al panel.
  useEffect(() => {
    if (esAppNativa && usuario && ruta === "portada") window.location.replace("#/panel");
  }, [usuario, ruta]);

  // Con la sesión lista y la página quieta, las secciones con 3D se preparan
  // ocultas: el primer toque en ellas ya no tiene que construir la escena.
  useEffect(() => {
    if (!usuario || sedes.length === 0) return;
    const preparar = () => setVisitadas((v) => [...new Set([...v, ...CON_3D])]);
    const ocioso = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const cancelar = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ocioso(preparar, { timeout: 4000 });
    return () => cancelar(id);
  }, [usuario, sedes.length]);

  // Botón atrás de Android dentro del panel: vuelve a la primera sección (lib/nativo.ts).
  useEffect(() => {
    if (!usuario || ruta === "portada") return;
    const inicio: Vista = usuario.rol === "CLIENTE" ? "mi-parqueo" : "disponibilidad";
    const atras = (e: Event) => {
      if (vista === inicio) return;
      e.preventDefault();
      setPrecarga(null);
      setVista(inicio);
    };
    window.addEventListener("parkway:atras", atras);
    return () => window.removeEventListener("parkway:atras", atras);
  }, [usuario, ruta, vista]);

  if (verificando) return esAppNativa ? <Abriendo /> : null;

  const entrar = (u: Usuario) => {
    setUsuario(u);
    setVista(u.rol === "CLIENTE" ? "mi-parqueo" : "ingreso");
    ir("panel");
  };

  if (esAppNativa && ruta === "portada" && !usuario) {
    return <Bienvenida onIngresar={entrar} onCorreo={() => ir("ingresar")} onCrear={() => ir("crear")} />;
  }

  if (!esAppNativa && ruta === "portada") {
    return <Portada enSesion={!!usuario} onIngresar={() => ir(usuario ? "panel" : "ingresar")} />;
  }

  if (!usuario) {
    return (
      <Login
        key={ruta === "crear" ? "crear" : "ingresar"}
        modoInicial={ruta === "crear" ? "crear" : "ingresar"}
        onVolver={() => ir("portada")}
        onIngresar={entrar}
      />
    );
  }

  const esPersonal = usuario.rol !== "CLIENTE";
  const sede = sedes.find((s) => s.id_parqueadero === idSede);
  const vistas = usuario.rol === "ADMINISTRADOR" ? VISTAS_ADMIN : esPersonal ? VISTAS_PERSONAL : VISTAS_CLIENTE;
  const vistaActual = vistas.some((v) => v.id === vista) ? vista : vistas[0].id;
  // Las secciones con plano 3D quedan montadas (y en pausa) tras la primera
  // visita: volver a ellas es instantáneo, sin reconstruir la escena.
  if (CON_3D.includes(vistaActual) && !visitadas.includes(vistaActual)) setVisitadas([...visitadas, vistaActual]);
  const viva = (v: Vista) => vistaActual === v || visitadas.includes(v);

  function salir() {
    setVisitadas([]);
    sesion.borrar();
    setUsuario(null);
    setVista("disponibilidad");
    ir("portada");
  }

  const navegacion = {
    usuario,
    secciones: vistas,
    actual: vistaActual,
    onIr: (v: Vista) => {
      setPrecarga(null);
      setVista(v);
      // Cada sección empieza arriba, no a la altura de la anterior.
      // Se desplaza el contenido o, en ventanas anchas y bajas, la página.
      document.querySelector(".contenido")?.scrollTo({ top: 0, behavior: "instant" });
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    sedes,
    idSede,
    onSede: setIdSede,
    onSalir: salir,
  };

  return (
    <div className={`app ${conMenu ? "con-menu" : ""}`}>
      {conMenu ? <MenuLateral {...navegacion} /> : <BarraSuperior {...navegacion} />}

      <main className="contenido">
        {errorCarga && <p className="alerta alerta-error" role="alert">{errorCarga}</p>}
        {usuario.rol === "CLIENTE" && <BannerAutorizacion />}
        {qrPendiente && usuario.rol === "CLIENTE" && <EntradaQr token={qrPendiente} onTerminar={terminarQr} />}
        {qrPendiente && esPersonal && (
          <p className="alerta alerta-error" role="alert">
            Este código QR es para que los clientes registren su ingreso desde su cuenta.{" "}
            <button className="enlace" onClick={terminarQr}>Cerrar</button>
          </p>
        )}
        {esPersonal && !errorCarga && sedes.length === 0 && usuario.rol === "OPERADOR" && (
          <div className="vacio"><p>Aún no tienes sedes asignadas. Pide al administrador que te dé acceso a una sede.</p></div>
        )}
        {sede && viva("disponibilidad") && <Disponibilidad key={`d${esPersonal}`} sede={sede} esPersonal={esPersonal} oculta={vistaActual !== "disponibilidad"} />}
        {sede && esPersonal && vistaActual === "ingreso" && (
          <Ingreso key={precarga?.placa ?? "nuevo"} sede={sede} tipos={tipos} inicial={precarga} />
        )}
        {sede && esPersonal && vistaActual === "reservas" && (
          <Reservas
            sede={sede}
            onRegistrarIngreso={(r) => {
              setPrecarga({ placa: r.placa, idTipo: r.id_tipo });
              setVista("ingreso");
            }}
          />
        )}
        {usuario.rol === "ADMINISTRADOR" && vistaActual === "bitacora" && <Bitacora />}
        {sede && usuario.rol === "ADMINISTRADOR" && vistaActual === "red" && <RedNeuronal sede={sede} />}
        {usuario.rol === "ADMINISTRADOR" && vistaActual === "sedes" && (
          <Sedes tipos={tipos} onCambio={() => setVersionSedes((n) => n + 1)} />
        )}
        {usuario.rol === "ADMINISTRADOR" && vistaActual === "pagos" && <Pagos sedes={sedes} />}
        {usuario.rol === "ADMINISTRADOR" && vistaActual === "reportes" && <Reportes sedes={sedes} tipos={tipos} />}
        {usuario.rol === "ADMINISTRADOR" && vistaActual === "usuarios" && (
          <Usuarios idActual={usuario.id_usuario} onCambio={() => setVersionSedes((n) => n + 1)} />
        )}
        {sede && esPersonal && vistaActual === "activos" && <Activos sede={sede} onIngreso={() => navegacion.onIr("ingreso")} />}
        {sede && esPersonal && vistaActual === "historial" && <Historial sede={sede} tipos={tipos} />}
        {sede && !esPersonal && viva("mi-parqueo") && (
          <MiParqueo sedes={sedes} sedeInicial={sede} onIrVehiculos={() => setVista("mis-vehiculos")} oculta={vistaActual !== "mi-parqueo"} />
        )}
        {!esPersonal && vistaActual === "mis-vehiculos" && <MisVehiculos tipos={tipos} />}
        {!esPersonal && vistaActual === "mi-historial" && <MiHistorial />}
        {!esPersonal && vistaActual === "notificaciones" && <Notificaciones />}
      </main>
      {!conMenu && <BarraInferior {...navegacion} />}
      {!esPersonal && <Notificador />}
      {/* Avisos al personal: ingresos con QR de sus sedes, en tiempo real. */}
      {esPersonal && (
        <AvisosOperador
          idUsuario={usuario.id_usuario}
          admin={usuario.rol === "ADMINISTRADOR"}
          sedes={sedes}
          onVer={(id, destino) => {
            setIdSede(id);
            setPrecarga(null);
            setVista(destino);
          }}
        />
      )}
    </div>
  );
}
