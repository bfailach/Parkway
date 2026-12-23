import { FormEvent, lazy, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, EstadoCliente, Parqueadero, Reserva, VehiculoCliente } from "../../lib/api";
import { PrediccionOcupacion } from "../../components/PrediccionOcupacion";
import { useConsulta } from "../../lib/useConsulta";
import { calcularCobro } from "../../lib/tarifa";
import { duracion, horaCorta, nombreTipo, pesos, resumenHorario } from "../../lib/formato";
import { useApariencia } from "../../lib/apariencia";
import { VistaVehiculo } from "../../components/VistaVehiculo";
import { MapaEspacios } from "../../components/MapaEspacios";
import { Placa } from "../../components/Placa";
import { crearControl, soportaWebGL } from "../../three/control";
import { contarPisos } from "../../components/FiltroPisos";
import { Selector } from "../../components/Selector";
import { Dialogo } from "../../components/Dialogo";
import { PANTALLA_AMPLIA, useConsultaCss } from "../../lib/usePantalla";
import { EscanerQr } from "../../components/EscanerQr";

const Escena = lazy(() => import("../../three/Escena"));

/** Reloj que avanza cada segundo, para cuentas regresivas y valores en vivo. */
function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return ahora;
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Inicio del cliente.
 * Muestra la reserva activa con su cuenta regresiva y la plaza en 3D, el
 * vehículo que está dentro con el valor acumulado, y el formulario para
 * reservar un espacio.
 */
export function MiParqueo({
  sedes,
  sedeInicial,
  onIrVehiculos,
  oculta = false,
}: {
  sedes: Parqueadero[];
  sedeInicial: Parqueadero;
  onIrVehiculos: () => void;
  /** Queda montada en segundo plano; al volver a verse, se pone al día. */
  oculta?: boolean;
}) {
  const estado = useConsulta(() => api.cliente.estado(), [], 10000);
  const vehiculos = useConsulta(() => api.cliente.vehiculos(), []);
  const ahora = useAhora();

  const recargar = () => {
    estado.recargar();
    vehiculos.recargar();
  };
  const yaVisible = useRef(!oculta);
  useEffect(() => {
    if (oculta) { yaVisible.current = false; return; }
    if (!yaVisible.current) recargar();
    yaVisible.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oculta]);

  const e = estado.datos;
  const disponibles = (vehiculos.datos ?? []).filter((v) => !v.dentro && !v.con_reserva);

  // Vista 3D del vehículo, salvo que el navegador no pueda o el cliente prefiera el plano 2D.
  const { plano2d } = useApariencia();
  const [sin3d, setSin3d] = useState(false);
  const con3d = useMemo(soportaWebGL, []) && !plano2d && !sin3d;
  // Reservas y vehículos dentro. Se ve uno a la vez; si hay varios, se elige arriba.
  const activos = [
    ...(e?.reservas ?? []).map((r) => ({ clave: `r${r.id_reserva}`, placa: r.placa, estado: "Reservado", reserva: r, registro: null })),
    ...(e?.dentro ?? []).map((r) => ({ clave: `d${r.id_registro}`, placa: r.placa, estado: "Dentro", reserva: null, registro: r })),
  ];
  const [clave, setClave] = useState("");
  const activo = activos.find((x) => x.clave === clave) ?? activos[0];

  // Sin nada activo se muestra el vehículo elegido para reservar.
  const [placa, setPlaca] = useState("");
  const elegido = disponibles.find((v) => v.placa === placa) ?? disponibles[0];

  // El formulario va al lado del vehículo; si no cabe o ya hay algo activo, en una ventana.
  const amplia = useConsultaCss(PANTALLA_AMPLIA);
  const [reservando, setReservando] = useState(false);
  const formAlLado = !activo && !!elegido && amplia;
  const formulario = (
    <FormReserva
      sedes={sedes}
      sedeInicial={sedeInicial}
      vehiculos={disponibles}
      placa={elegido?.placa ?? ""}
      onPlaca={setPlaca}
      minutos={e?.minutosReserva ?? 30}
      onReservada={() => {
        setReservando(false);
        setClave("");
        recargar();
      }}
    />
  );
  const vehiculoDe = (p: string) => vehiculos.datos?.find((v) => v.placa === p);

  return (
    <div className="pagina pagina-parqueo" hidden={oculta}>
      <header className="pagina-cabeza">
        <h1 className="pagina-titulo">Mi parqueo</h1>
        <div className="parqueo-acciones">
          {/* Entrada con QR sin salir de Parkway */}
          <EscanerQr />
          {activo && disponibles.length > 0 && (
            <button className="boton boton-primario" onClick={() => setReservando(true)}><span>Reservar otro<span className="solo-ancho"> espacio</span></span></button>
          )}
        </div>
      </header>

      {estado.error && <p className="alerta alerta-error" role="alert">{estado.error}</p>}

      {activos.length > 1 && (
        <div className="parqueo-activos" role="group" aria-label="Tus vehículos activos">
          {activos.map((x) => (
            <button key={x.clave} className="boton boton-secundario" aria-pressed={x === activo} onClick={() => setClave(x.clave)}>
              {x.placa} <small>{x.estado}</small>
            </button>
          ))}
        </div>
      )}

      {activo?.reserva && e && (
        <ReservaActiva
          key={activo.clave}
          reserva={activo.reserva}
          ahora={ahora}
          minutos={e.minutosReserva}
          onCambio={recargar}
          vehiculo={vehiculoDe(activo.placa)}
          con3d={con3d}
          alFallar3d={() => setSin3d(true)}
        />
      )}

      {activo?.registro && (
        <VehiculoDentro
          key={activo.clave}
          registro={activo.registro}
          piso={vehiculoDe(activo.placa)?.piso ?? null}
          ahora={ahora}
          con3d={con3d}
          alFallar3d={() => setSin3d(true)}
        />
      )}

      {e && !activo && elegido && (
        <Cuadro
          nombre={`Vehículo ${elegido.placa}, fuera del parqueadero`}
          placa={elegido.placa}
          detalle={descripcion(elegido.tipo, elegido.marca, elegido.color)}
          vista={con3d && (
            <VistaVehiculo tipo={elegido.tipo} marca={elegido.marca} color={elegido.color} placa={elegido.placa} semilla={semillaDe(elegido.placa)} alFallar={() => setSin3d(true)} />
          )}
        >
          {formAlLado ? (
            <div className="panel parqueo-formulario">{formulario}</div>
          ) : (
            <div className="panel parqueo-fuera">
              <div>
                <strong>Fuera del parqueadero</strong>
                <p className="tenue">Aparta un espacio antes de salir o escanea el QR al llegar.</p>
              </div>
              {disponibles.length > 1 && (
                <div className="parqueo-activos" role="group" aria-label="Tus vehículos">
                  {disponibles.map((o) => (
                    <button key={o.placa} className="boton boton-secundario" aria-pressed={o.placa === elegido.placa} onClick={() => setPlaca(o.placa)}>{o.placa}</button>
                  ))}
                </div>
              )}
              <button className="boton boton-primario boton-ancho" onClick={() => setReservando(true)}>Reservar un espacio</button>
            </div>
          )}
        </Cuadro>
      )}

      {vehiculos.datos && vehiculos.datos.length === 0 && (
        <div className="vacio vacio-accion">
          <p>Para reservar, primero agrega la placa de tu vehículo.</p>
          <button className="boton boton-primario" onClick={onIrVehiculos}>Agregar vehículo</button>
        </div>
      )}
      {!formAlLado && disponibles.length > 0 && (
        <Dialogo abierto={reservando} titulo="Reservar un espacio" onCerrar={() => setReservando(false)}>
          {reservando && formulario}
        </Dialogo>
      )}

      {e && vehiculos.datos && vehiculos.datos.length > 0 && disponibles.length === 0 && !activo && (
        <div className="vacio"><p>Tus vehículos no están disponibles para reservar en este momento.</p></div>
      )}
    </div>
  );
}

const descripcion = (tipo: string, marca?: string | null, color?: string | null) => [marca ?? nombreTipo(tipo), color?.toLowerCase()].filter(Boolean).join(", ");

/** Número estable a partir de la placa, para el color de un vehículo sin color registrado. */
const semillaDe = (placa: string) => [...placa].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100003, 7);

/**
 * Marco común de Mi parqueo: el vehículo en grande y sus datos al lado
 * (debajo, en el celular). Con `edificio` se puede pasar del vehículo al
 * plano de la sede; sin 3D se ve el plano.
 */
function Cuadro({ nombre, placa, detalle, vista, edificio, children }: {
  nombre: string;
  placa: string;
  detalle?: string;
  vista?: ReactNode;
  edificio?: { idSede: number; codigo: string };
  children: ReactNode;
}) {
  const [enEdificio, setEnEdificio] = useState(false);
  const mostrarEdificio = !!edificio && (enEdificio || !vista);
  return (
    <section className={`parqueo-cuadro ${vista || edificio ? "" : "sin-vista"}`} aria-label={nombre}>
      <div className="panel parqueo-vista">
        <div className="parqueo-vista-cabeza">
          <Placa placa={placa} tamano="md" />
          {detalle && <span className="parqueo-detalle">{detalle}</span>}
          {vista && edificio && (
            <div className="conmutador" role="tablist" aria-label="Qué ver">
              <button role="tab" aria-selected={!enEdificio} onClick={() => setEnEdificio(false)}>Vehículo</button>
              <button role="tab" aria-selected={enEdificio} onClick={() => setEnEdificio(true)}>Edificio</button>
            </div>
          )}
        </div>
        {(vista || edificio) && (
          <div className="parqueo-lienzo">
            {vista && <div className="parqueo-capa" hidden={mostrarEdificio}>{vista}</div>}
            {mostrarEdificio && <EnEdificio {...edificio!} />}
          </div>
        )}
      </div>
      <div className="parqueo-datos">{children}</div>
    </section>
  );
}

/** Vehículo dentro del parqueadero: dónde está, cuánto lleva y cuánto va a pagar. */
function VehiculoDentro({
  registro: r,
  piso,
  ahora,
  con3d,
  alFallar3d,
}: {
  registro: EstadoCliente["dentro"][number];
  piso: number | null;
  ahora: number;
  con3d: boolean;
  alFallar3d: () => void;
}) {
  const min = Math.max(1, Math.ceil((ahora - new Date(r.fecha_ingreso).getTime()) / 60000));
  const cobro = r.valor_hora != null ? calcularCobro(min, r) : null;
  return (
    <Cuadro
      nombre={`Vehículo ${r.placa} dentro del parqueadero`}
      placa={r.placa}
      detalle={descripcion(r.tipo, r.marca, r.color)}
      edificio={r.id_parqueadero != null ? { idSede: r.id_parqueadero, codigo: r.codigo_espacio } : undefined}
      vista={con3d && <VistaVehiculo tipo={r.tipo} marca={r.marca} color={r.color} placa={r.placa} semilla={r.id_registro} alFallar={alFallar3d} />}
    >
      <div className="panel parqueo-espacio">
        <span className="rotulo">Tu espacio</span>
        <strong className="cifra-grande">{r.codigo_espacio}</strong>
        <span>{piso != null ? `Piso ${piso}, ` : ""}{r.sede}</span>
      </div>
      <dl className="panel parqueo-cifras">
        <div><dt>Tiempo</dt><dd>{duracion(min)}</dd></div>
        <div><dt>Valor hasta ahora</dt><dd>{pesos(cobro?.total ?? null)}</dd></div>
      </dl>
      <div className="panel parqueo-resto">
        <dl className="lista-datos">
          <div><dt>Ingresó</dt><dd>{horaCorta(r.fecha_ingreso)}</dd></div>
          <div><dt>Tarifa por hora</dt><dd>{pesos(r.valor_hora)}</dd></div>
          <div><dt>Cada 15 minutos</dt><dd>{pesos(r.valor_fraccion)}</dd></div>
          {/* Transparencia: el tipo con el que se registró define la tarifa */}
          <div><dt>Registrado como</dt><dd>{nombreTipo(r.tipo)}</dd></div>
        </dl>
        <p className="nota-pie">¿El tipo o la placa no son los de tu vehículo? Díselo al operador antes de salir para que lo corrija.</p>
      </div>
    </Cuadro>
  );
}

/** El plano de la sede con el espacio del cliente resaltado: 3D o, si no se puede o no lo quiere, 2D. */
function EnEdificio({ idSede, codigo }: { idSede: number; codigo: string }) {
  const control = useRef(crearControl("panel"));
  const webgl = useMemo(soportaWebGL, []);
  const { plano2d } = useApariencia();
  const plano = useConsulta(() => api.plano(idSede), [idSede], 10000, { sede: idSede });
  const mio = plano.datos?.find((x) => x.codigo === codigo);
  if (!plano.datos) return <div className="visor-cargando">Cargando el plano...</div>;
  if (plano2d || !webgl) return <div className="parqueo-plano"><MapaEspacios espacios={plano.datos} resaltado={mio?.id_espacio} /></div>;
  return (
    <Suspense fallback={<div className="visor-cargando">Cargando el plano...</div>}>
      <Escena
        className="visor-3d-lienzo"
        espacios={plano.datos}
        control={control}
        resaltarId={mio?.id_espacio ?? null}
        pisoVisible={contarPisos(plano.datos) > 1 ? mio?.piso ?? null : null}
      />
      <p className="visor-ayuda">Tu espacio es el que parpadea en azul.</p>
    </Suspense>
  );
}

function ReservaActiva({
  reserva,
  ahora,
  minutos,
  onCambio,
  vehiculo: v,
  con3d,
  alFallar3d,
}: {
  reserva: Reserva;
  ahora: number;
  minutos: number;
  onCambio: () => void;
  vehiculo?: VehiculoCliente;
  con3d: boolean;
  alFallar3d: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restante = new Date(reserva.fecha_fin).getTime() - ahora;
  const total = minutos * 60000;
  const vencida = restante <= 0;

  useEffect(() => {
    if (vencida) onCambio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vencida]);

  async function cancelar() {
    setError(null);
    try {
      await api.cliente.cancelarReserva(reserva.id_reserva);
      onCambio();
    } catch (ex) {
      setError(ex instanceof ApiError ? ex.message : "No se pudo cancelar la reserva");
    }
  }

  return (
    <Cuadro
      nombre={`Reserva del espacio ${reserva.codigo_espacio}`}
      placa={reserva.placa}
      detalle={v && descripcion(v.tipo, v.marca, v.color)}
      edificio={{ idSede: reserva.id_parqueadero, codigo: reserva.codigo_espacio }}
      vista={con3d && v && <VistaVehiculo tipo={v.tipo} marca={v.marca} color={v.color} placa={v.placa} semilla={semillaDe(v.placa)} alFallar={alFallar3d} />}
    >
      <div className="panel parqueo-espacio parqueo-reservado">
        <span className="rotulo">Tu espacio reservado</span>
        <strong className="cifra-grande">{reserva.codigo_espacio}</strong>
        <span>{reserva.sede}</span>
      </div>
      <div className="panel parqueo-cuenta" role="timer" aria-live="off">
        <span className="rotulo">Tiempo para llegar</span>
        <strong className={`cuenta-numero ${restante < 5 * 60000 ? "urgente" : ""}`}>{mmss(restante)}</strong>
        <span className="cuenta-barra"><span style={{ transform: `scaleX(${Math.max(0, restante / total)})` }} /></span>
        <span className="tenue">Hasta las {horaCorta(reserva.fecha_fin)}</span>
      </div>
      <div className="panel parqueo-resto">
        <p>Al llegar, di tu placa en la portería. Si no llegas a tiempo, el espacio se libera.</p>
        {error && <p className="alerta alerta-error" role="alert">{error}</p>}
        <div className="reserva-acciones">
          {confirmando ? (
            <>
              <span>¿Cancelar la reserva?</span>
              <button className="boton boton-secundario" onClick={() => setConfirmando(false)}>No</button>
              <button className="boton boton-peligro" onClick={cancelar}>Sí, cancelar</button>
            </>
          ) : (
            <button className="boton boton-secundario" onClick={() => setConfirmando(true)}>Cancelar reserva</button>
          )}
        </div>
      </div>
    </Cuadro>
  );
}

function FormReserva({
  sedes,
  sedeInicial,
  vehiculos,
  minutos,
  placa,
  onPlaca,
  onReservada,
}: {
  sedes: Parqueadero[];
  sedeInicial: Parqueadero;
  vehiculos: VehiculoCliente[];
  minutos: number;
  placa: string;
  onPlaca: (placa: string) => void;
  onReservada: () => void;
}) {
  const [idSede, setIdSede] = useState(sedeInicial.id_parqueadero);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const resumen = useConsulta(() => api.resumen(idSede), [idSede], 5000, { sede: idSede });
  // Solo se puede reservar con la sede abierta y si la reserva termina antes del cierre.
  const horario = useConsulta(() => api.horario(idSede), [idSede], 60000, { tiempoReal: false });

  const vehiculo = vehiculos.find((v) => v.placa === placa);
  const cupos = resumen.datos?.porTipo.find((t) => t.id_tipo === vehiculo?.id_tipo);
  const sinCupo = cupos != null && cupos.libres === 0;
  const tipoSinEspacios = resumen.datos != null && vehiculo != null && !cupos;
  const h = horario.datos;
  const cerrada = h != null && !h.abierto;
  const cierraPronto = h != null && h.abierto && h.minutosParaCerrar != null && h.minutosParaCerrar < minutos;
  const sinHorario = cerrada || cierraPronto;

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (!vehiculo) return;
    setEnviando(true);
    setError(null);
    try {
      await api.cliente.reservar(vehiculo.placa, idSede);
      onReservada();
    } catch (ex) {
      setError(ex instanceof ApiError ? ex.message : "No se pudo reservar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="bloque-reserva" aria-labelledby="titulo-reservar">
      <div className="bloque-reserva-texto">
        <h2 id="titulo-reservar" className="bloque-titulo">Reservar un espacio</h2>
        <p>Apartamos el primer espacio libre para tu vehículo. Tienes {minutos} minutos para llegar.</p>
      </div>
      <form className="form-reserva" onSubmit={enviar}>
        <div className="campo">
          <span className="campo-rotulo">Sede</span>
          <Selector
            etiqueta="Sede"
            valor={String(idSede)}
            opciones={sedes.map((s) => ({ valor: String(s.id_parqueadero), texto: s.nombre }))}
            onChange={(v) => setIdSede(Number(v))}
          />
        </div>

        <fieldset className="campo">
          <legend className="campo-rotulo">Vehículo</legend>
          <div className="segmentos">
            {vehiculos.map((v) => (
              <label key={v.placa} className="segmento">
                <input type="radio" name="vehiculo" checked={v.placa === placa} onChange={() => onPlaca(v.placa)} />
                <span>
                  {v.placa}
                  <small>{nombreTipo(v.tipo)}{v.marca ? `, ${v.marca}` : ""}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {h && (
          <div className={`horario-reserva ${sinHorario ? "horario-cerrado" : ""}`} aria-live="polite">
            <strong>
              {cerrada
                ? h.mensaje
                : cierraPronto
                  ? `Cierra en ${h.minutosParaCerrar} min: ya no alcanza para una reserva de ${minutos} min`
                  : h.mensaje}
            </strong>
            <span className="tenue">{resumenHorario(h.horarios)}</span>
          </div>
        )}

        <p className={`form-reserva-cupos ${sinCupo || tipoSinEspacios ? "sin-cupo" : ""}`} aria-live="polite">
          {tipoSinEspacios
            ? "Esta sede no tiene espacios para este tipo de vehículo."
            : cupos
              ? cupos.libres === 0
                ? "No hay cupos libres para este vehículo en la sede."
                : `${cupos.libres} ${cupos.libres === 1 ? "cupo libre" : "cupos libres"} para ${nombreTipo(cupos.tipo).toLowerCase()} ahora.`
              : "Consultando cupos..."}
        </p>

        {vehiculo && !tipoSinEspacios && (
          <PrediccionOcupacion idSede={idSede} idTipo={vehiculo.id_tipo} onCambiarSede={setIdSede} />
        )}

        {error && <p className="alerta alerta-error" role="alert">{error}</p>}
        <button className="boton boton-primario boton-ancho" disabled={enviando || !vehiculo || sinCupo || tipoSinEspacios || sinHorario}>
          {enviando ? "Reservando..." : sinHorario ? "Fuera del horario de la sede" : "Reservar espacio"}
        </button>
      </form>
    </section>
  );
}
