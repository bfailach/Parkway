import { esAppNativa } from "../lib/plataforma";
import { ReactNode, startTransition, useEffect, useState } from "react";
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
}

const NOMBRE_ROL = { CLIENTE: "Cliente", OPERADOR: "Operador", ADMINISTRADOR: "Administrador" };

/** Trazos de los íconos, en una cuadrícula de 24. */
const TRAZOS: Record<Vista | "mas", string> = {
  disponibilidad: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  ingreso: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9.500 16.500 14 12l-4.500-4.500M14 12H3",
  activos: "M3 10l9-6 9 6M5.500 19.500v-3.200l1.200-3h10.600l1.200 3v3.200M5.500 18h13",
  reservas: "M5 6h14v14H5zM5 10h14M9 3v5M15 3v5",
  historial: "M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.5",
  bitacora: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  sedes: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  usuarios: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.500a3.5 3.5 0 0 1 0 6M18 14.500c2 .8 3 2.8 3 5.5",
  reportes: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  pagos: "M3 6h18v12H3zM3 10h18M7 14.500h3",
  red: "M6 6.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M6 20.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M18 13.500a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M7.5 5.800l9 5.400M7.5 18.200l9-5.4",
  notificaciones: "M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20h4",
  "mi-parqueo": "M7 3.500h10A3.500 3.500 0 0 1 20.500 7v10a3.500 3.500 0 0 1-3.500 3.500H7A3.500 3.500 0 0 1 3.500 17V7A3.500 3.500 0 0 1 7 3.500zM10 16.500v-9h3a2.700 2.700 0 0 1 0 5.400h-3",
  "mis-vehiculos": "M5 13l1.6-4.4A2 2 0 0 1 8.5 7.300h7a2 2 0 0 1 1.9 1.300L19 13M4 13h16v4.500H4zM7 17.500V19M17 17.500V19M7.500 15.200h.01M16.500 15.200h.01",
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

function Boton({ s, actual, onIr, soloIcono = false }: { s: Seccion; actual: Vista; onIr: (v: Vista) => void; soloIcono?: boolean }) {
  return (
    <button
      className="nav-item"
      aria-current={actual === s.id ? "page" : undefined}
      aria-label={soloIcono ? s.nombre : undefined}
      title={soloIcono ? s.nombre : undefined}
      onClick={() => onIr(s.id)}
    >
      <Icono de={s.id} />
      {!soloIcono && <span>{s.nombre}</span>}
    </button>
  );
}

const esPersonal = (u: Usuario) => u.rol !== "CLIENTE";

function Avisos({ usuario: u }: { usuario: Usuario }) {
  return esPersonal(u) ? <BotonAvisos idUsuario={u.id_usuario} admin={u.rol === "ADMINISTRADOR"} /> : null;
}

/** En la web la marca lleva a la portada; en la app de Android no hay portada. */
const ENLACE_MARCA = esAppNativa
  ? { href: "#/panel", "aria-label": "Parkway" }
  : { href: "#/", "aria-label": "Parkway, ir a la portada" };

/** Computador: menú fijo a la izquierda con la marca, la sede, las secciones y la cuenta. */
export function MenuLateral(p: Props) {
  const { usuario: u, secciones, actual, onIr } = p;
  return (
    <aside className="menu">
      <a {...ENLACE_MARCA} className="marca">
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
      <a {...ENLACE_MARCA} className="marca"><SenalP pequena /></a>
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
  // La sección elegida se marca al instante. La página nueva (a veces el
  // plano 3D, que tarda) se monta después, sin frenar la barra.
  const [marcada, setMarcada] = useState(actual);
  useEffect(() => setMarcada(actual), [actual]);
  useEffect(() => {
    document.body.classList.add("con-barra-inferior");
    return () => document.body.classList.remove("con-barra-inferior");
  }, []);
  const directas = secciones.slice(0, 4);
  const otras = secciones.slice(4);
  const irSuave = (v: Vista) => {
    if (v === marcada) return;
    setMarcada(v);
    requestAnimationFrame(() => setTimeout(() => startTransition(() => onIr(v)), 0));
  };
  const ir = (v: Vista) => {
    setAbierto(false);
    irSuave(v);
  };
  const Fila = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
    <div className="mas-fila"><span>{titulo}</span>{children}</div>
  );
  return (
    <>
      <nav className="barra-inferior" aria-label="Secciones">
        {directas.map((s) => <Boton key={s.id} s={s} actual={marcada} onIr={irSuave} soloIcono />)}
        <button className="nav-item nav-mas" aria-label="Más" title="Más" aria-haspopup="dialog" aria-expanded={abierto} aria-current={otras.some((s) => s.id === marcada) ? "page" : undefined} onClick={() => setAbierto(true)}>
          <Icono de="mas" />
        </button>
      </nav>
      <Dialogo abierto={abierto} titulo="Más" onCerrar={() => setAbierto(false)}>
        <div className="mas-secciones">
          {otras.map((s) => <Boton key={s.id} s={s} actual={marcada} onIr={ir} />)}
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
