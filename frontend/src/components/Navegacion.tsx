import { ReactNode, useState } from "react";
import { Parqueadero, Usuario } from "../lib/api";
import { SenalP } from "./SenalP";
import { Selector } from "./Selector";
import { Dialogo } from "./Dialogo";
import { BotonAccesibilidad, BotonTema } from "./Apariencia";
import { BotonInstalar } from "./Instalar";
import { BotonAvisos } from "./AvisosOperador";

export type Vista =
  | "disponibilidad"
  | "ingreso"
  | "activos"
  | "reservas"
  | "historial"
  | "bitacora"
  | "sedes"
  | "usuarios"
  | "reportes"
  | "pagos"
  | "red"
  | "notificaciones"
  | "mi-parqueo"
  | "mis-vehiculos"
  | "mi-historial";

export interface Seccion {
  id: Vista;
  nombre: string;
  /** Nombre para la barra inferior del celular, donde caben unas once letras. */
  corto?: string;
}

const NOMBRE_ROL = { CLIENTE: "Cliente", OPERADOR: "Operador", ADMINISTRADOR: "Administrador" };

/** Trazos de los íconos, en una cuadrícula de 24. */
const TRAZOS: Record<Vista | "mas", string> = {
  disponibilidad: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  ingreso: "M12 5v14M5 12h14",
  activos: "M5 11l2-5h10l2 5M4 11h16v6H4zM7 17v2M17 17v2",
  reservas: "M5 6h14v14H5zM5 10h14M9 3v5M15 3v5",
  historial: "M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.5",
  bitacora: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  sedes: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  usuarios: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.500a3.5 3.5 0 0 1 0 6M18 14.500c2 .8 3 2.8 3 5.5",
  reportes: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  pagos: "M3 6h18v12H3zM3 10h18M7 14.500h3",
  red: "M6 6.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M6 20.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M18 13.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M7.5 5.800l9 5.400M7.5 18.200l9-5.4",
  notificaciones: "M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20h4",
  "mi-parqueo": "M5 11l2-5h10l2 5M4 11h16v6H4zM7 17v2M17 17v2",
  "mis-vehiculos": "M4 6h16M4 12h16M4 18h10",
  "mi-historial": "M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.800L4 8.500M4 4v4.500h4.5",
  mas: "M5 12h.01M12 12h.01M19 12h.01",
};

function Icono({ de }: { de: Vista | "mas" }) {
  return (
    <svg className="nav-icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={de === "mas" ? 3.2 : 2} strokeLinecap="round" strokeLinejoin="round">
      <path d={TRAZOS[de]} />
    </svg>
  );
}

interface Props {
  usuario: Usuario;
  secciones: Seccion[];
  actual: Vista;
  onIr: (v: Vista) => void;
  sedes: Parqueadero[];
  idSede: number | null;
  onSede: (id: number) => void;
  onSalir: () => void;
}

function SelectorSede({ sedes, idSede, onSede }: Pick<Props, "sedes" | "idSede" | "onSede">) {
  if (sedes.length === 0) return null;
  return (
    <Selector
      className="selector-sede"
      etiqueta="Sede"
      valor={String(idSede ?? "")}
      opciones={sedes.map((s) => ({ valor: String(s.id_parqueadero), texto: s.nombre }))}
      onChange={(v) => onSede(Number(v))}
    />
  );
}

function Boton({ s, actual, onIr, corto = false }: { s: Seccion; actual: Vista; onIr: (v: Vista) => void; corto?: boolean }) {
  return (
    <button className="nav-item" aria-current={actual === s.id ? "page" : undefined} onClick={() => onIr(s.id)}>
      <Icono de={s.id} />
      <span>{corto ? s.corto ?? s.nombre : s.nombre}</span>
    </button>
  );
}

const esPersonal = (u: Usuario) => u.rol !== "CLIENTE";

function Avisos({ usuario: u }: { usuario: Usuario }) {
  return esPersonal(u) ? <BotonAvisos idUsuario={u.id_usuario} admin={u.rol === "ADMINISTRADOR"} /> : null;
}

/** Computador: menú fijo a la izquierda con la marca, la sede, las secciones y la cuenta. */
export function MenuLateral(p: Props) {
  const { usuario: u, secciones, actual, onIr } = p;
  return (
    <aside className="menu">
      <a href="#/" className="marca" aria-label="Parkway, ir a la portada">
        <SenalP pequena />Parkway
      </a>
      <SelectorSede {...p} />
      <nav className="menu-secciones" aria-label="Secciones">
        {secciones.map((s) => <Boton key={s.id} s={s} actual={actual} onIr={onIr} />)}
      </nav>
      <div className="menu-cuenta">
        <div className="menu-usuario">
          <strong>{u.nombre}</strong>
          <span>{NOMBRE_ROL[u.rol]}</span>
        </div>
        <div className="controles">
          <Avisos usuario={u} />
          <BotonAccesibilidad />
          <BotonTema />
          <BotonInstalar />
        </div>
        <button className="nav-item menu-salir" onClick={p.onSalir}>Cerrar sesión</button>
      </div>
    </aside>
  );
}

/** Celular y app de Android: la marca y la sede arriba. */
export function BarraSuperior(p: Props) {
  return (
    <header className="barra">
      <a href="#/" className="marca" aria-label="Parkway, ir a la portada"><SenalP pequena /></a>
      <SelectorSede {...p} />
      <Avisos usuario={p.usuario} />
    </header>
  );
}

/**
 * Celular y app de Android: las cuatro secciones más usadas al alcance del
 * pulgar. Las demás, la apariencia y la cuenta se abren con "Más".
 */
export function BarraInferior({ usuario: u, secciones, actual, onIr, onSalir }: Props) {
  const [abierto, setAbierto] = useState(false);
  const directas = secciones.slice(0, 4);
  const otras = secciones.slice(4);
  const ir = (v: Vista) => {
    setAbierto(false);
    onIr(v);
  };
  const Fila = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
    <div className="mas-fila"><span>{titulo}</span>{children}</div>
  );
  return (
    <>
      <nav className="barra-inferior" aria-label="Secciones">
        {directas.map((s) => <Boton key={s.id} s={s} actual={actual} onIr={onIr} corto />)}
        <button className="nav-item nav-mas" aria-haspopup="dialog" aria-expanded={abierto} aria-current={otras.some((s) => s.id === actual) ? "page" : undefined} onClick={() => setAbierto(true)}>
          <Icono de="mas" />
          <span>Más</span>
        </button>
      </nav>
      <Dialogo abierto={abierto} titulo="Más" onCerrar={() => setAbierto(false)}>
        <div className="mas-secciones">
          {otras.map((s) => <Boton key={s.id} s={s} actual={actual} onIr={ir} />)}
        </div>
        <Fila titulo="Accesibilidad"><BotonAccesibilidad /></Fila>
        <Fila titulo="Modo claro u oscuro"><BotonTema /></Fila>
        <div className="mas-instalar"><BotonInstalar variante="boton" /></div>
        <div className="mas-cuenta">
          <div className="menu-usuario">
            <strong>{u.nombre}</strong>
            <span>{NOMBRE_ROL[u.rol]}</span>
          </div>
          <button className="boton boton-secundario" onClick={onSalir}>Cerrar sesión</button>
        </div>
      </Dialogo>
    </>
  );
}
