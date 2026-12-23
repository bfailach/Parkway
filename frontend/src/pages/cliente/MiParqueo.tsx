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
}: {
  sedes: Parqueadero[];
  sedeInicial: Parqueadero;
  onIrVehiculos: () => void;
}) {
  const estado = useConsulta(() => api.cliente.estado(), [], 10000);
  const vehiculos = useConsulta(() => api.cliente.vehiculos(), []);
  const ahora = useAhora();

  const recargar = () => {
    estado.recargar();
    vehiculos.recargar();
  };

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
  const enEspera = con3d && !!e && !activo ? elegido : undefined;
  // Con un vehículo en pantalla, el título va sobre la escena.
  const tituloEncima = con3d && !estado.error && (!!activo?.registro || !!enEspera);

  // El formulario va al lado del vehículo; si no cabe o ya hay algo activo, en una ventana.
  const amplia = useConsultaCss(PANTALLA_AMPLIA);
  const [reservando, setReservando] = useState(false);
  const formAlLado = !!enEspera && amplia;
  const formEnVentana = con3d && !formAlLado && disponibles.length > 0;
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

  return (
    <div className={`pagina pagina-parqueo ${tituloEncima ? "pagina-vehiculo" : ""} ${formAlLado ? "con-formulario" : ""}`}>
      <header className="pagina-cabeza">
        <div>
          <h1 className="pagina-titulo">Mi parqueo</h1>
          <p className="pagina-sub">
            {tituloEncima ? "Arrastra para girar la vista." : "Tus reservas y tus vehículos dentro del parqueadero, en tiempo real."}
          </p>
        </div>
        <div className="parqueo-acciones">
          {activo && formEnVentana && (
            <button className="boton boton-secundario" onClick={() => setReservando(true)}>Reservar otro espacio</button>
          )}
          {/* Entrada con QR sin salir de Parkway */}
          <EscanerQr />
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
          vehiculo={vehiculos.datos?.find((v) => v.placa === activo.placa)}
          con3d={con3d}
          alFallar3d={() => setSin3d(true)}
        />
      )}

      {activo?.registro && (
        <VehiculoDentro
          key={activo.clave}
          registro={activo.registro}
          piso={vehiculos.datos?.find((v) => v.placa === activo.placa)?.piso ?? null}
          ahora={ahora}
          con3d={con3d}
          alFallar3d={() => setSin3d(true)}
        />
      )}

      {enEspera && (
        <VehiculoFuera vehiculo={enEspera} opciones={disponibles} onElegir={setPlaca} onReservar={() => setReservando(true)} alFallar3d={() => setSin3d(true)}>
          {formAlLado && formulario}
        </VehiculoFuera>
      )}

      {vehiculos.datos && vehiculos.datos.length === 0 && (
        <div className="vacio vacio-accion">
          <p>Para reservar, primero agrega la placa de tu vehículo.</p>
          <button className="boton boton-primario" onClick={onIrVehiculos}>Agregar vehículo</button>
        </div>
      )}
      {!con3d && disponibles.length > 0 && formulario}
      {formEnVentana && (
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
  const [enEdificio, setEnEdificio] = useState(false);
  const min = Math.max(1, Math.ceil((ahora - new Date(r.fecha_ingreso).getTime()) / 60000));
  const cobro = r.valor_hora != null ? calcularCobro(min, r) : null;
  const tarifa = `${pesos(r.valor_hora)} la hora, ${pesos(r.valor_fraccion)} cada 15 min`;
  const nota = "¿El tipo o la placa no son los de tu vehículo? Díselo al operador antes de salir para que lo corrija.";

  if (con3d) {
    return (
      <section className="vehiculo-dentro" aria-label={`Vehículo ${r.placa} dentro del parqueadero`}>
        <div className="vehiculo-escena">
          <VistaVehiculo
            tipo={r.tipo}
            marca={r.marca}
            color={r.color}
            placa={r.placa}
            espacio={r.codigo_espacio}
            semilla={r.id_registro}
            tiempo={duracion(min)}
            valor={pesos(cobro?.total ?? null)}
            oculta={enEdificio}
            alFallar={alFallar3d}
          />
          {enEdificio && r.id_parqueadero != null && <EnEdificio idSede={r.id_parqueadero} codigo={r.codigo_espacio} />}
          <div className="vehiculo-espacio">
            <span>Tu vehículo está en</span>
            <strong>{r.codigo_espacio}</strong>
            <span className="vehiculo-sede">{r.sede}{piso != null ? `, piso ${piso}` : ""}</span>
          </div>
          <button className="boton boton-primario vehiculo-cambiar" onClick={() => setEnEdificio((v) => !v)}>
            {enEdificio ? "Ver mi vehículo" : "Ver en el edificio"}
          </button>
        </div>
        <dl className="vehiculo-datos">
          <div><dt>Placa</dt><dd>{r.placa}</dd></div>
          <div><dt>Ingresó</dt><dd>{horaCorta(r.fecha_ingreso)}</dd></div>
          {/* Transparencia: el tipo con el que se registró define la tarifa */}
          <div><dt>Registrado como</dt><dd>{nombreTipo(r.tipo)}</dd></div>
          <div><dt>Tarifa</dt><dd>{tarifa}</dd></div>
          <p className="tenue">{nota}</p>
        </dl>
      </section>
    );
  }

  return (
    <section className="tarjeta-dentro" aria-label={`Vehículo ${r.placa} dentro del parqueadero`}>
      <div className="tarjeta-dentro-espacio">
        <span className="tenue">Tu vehículo está en</span>
        <strong>{r.codigo_espacio}</strong>
        <span>{r.sede}</span>
      </div>
      <div className="tarjeta-dentro-datos">
        <Placa placa={r.placa} tamano="md" />
        <dl className="tiquete-datos">
          <div><dt>Ingresó</dt><dd>{horaCorta(r.fecha_ingreso)}</dd></div>
          <div><dt>Tiempo</dt><dd>{duracion(min)}</dd></div>
          <div><dt>Registrado como</dt><dd>{nombreTipo(r.tipo)}</dd></div>
        </dl>
      </div>
      <div className="tarjeta-dentro-valor">
        <span className="tenue">Valor hasta ahora</span>
        <strong>{pesos(cobro?.total ?? null)}</strong>
        <span className="tenue">Tarifa de {nombreTipo(r.tipo).toLowerCase()}: {tarifa}</span>
        <span className="tenue nota">{nota}</span>
      </div>
    </section>
  );
}

/** Vehículo registrado que no está dentro ni tiene reserva. */
function VehiculoFuera({
  vehiculo: v,
  opciones,
  onElegir,
  onReservar,
  alFallar3d,
  children,
}: {
  vehiculo: VehiculoCliente;
  opciones: VehiculoCliente[];
  onElegir: (placa: string) => void;
  onReservar: () => void;
  alFallar3d: () => void;
  /** Formulario de reserva, cuando cabe al lado del vehículo. */
  children?: ReactNode;
}) {
  return (
    <section className="vehiculo-dentro" aria-label={`Vehículo ${v.placa}, fuera del parqueadero`}>
      <div className="vehiculo-escena">
        <VistaVehiculo tipo={v.tipo} marca={v.marca} color={v.color} placa={v.placa} semilla={semillaDe(v.placa)} margenDerecho={children ? ANCHO_FORMULARIO : 0} alFallar={alFallar3d} />
        <div className="vehiculo-espacio">
          <span>Fuera del parqueadero</span>
          <strong className="vehiculo-placa">{v.placa}</strong>
          <span className="vehiculo-sede">{[nombreTipo(v.tipo), v.marca, v.color?.toLowerCase()].filter(Boolean).join(", ")}</span>
        </div>
        {children ? (
          <div className="vehiculo-formulario">{children}</div>
        ) : (
          <button className="boton boton-primario vehiculo-cambiar" onClick={onReservar}>Reservar un espacio</button>
        )}
      </div>
      {!children && opciones.length > 1 && (
        <div className="vehiculo-opciones" role="group" aria-label="Tus vehículos">
          {opciones.map((o) => (
            <button key={o.placa} className="boton boton-secundario" aria-pressed={o.placa === v.placa} onClick={() => onElegir(o.placa)}>{o.placa}</button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Lo que tapa el formulario sobre la escena, en píxeles (ajuste.css). */
const ANCHO_FORMULARIO = 420;

/** Número estable a partir de la placa, para el color de un vehículo sin color registrado. */
const semillaDe = (placa: string) => [...placa].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100003, 7);

/** El plano 3D de la sede con el espacio del cliente resaltado. */
function EnEdificio({ idSede, codigo }: { idSede: number; codigo: string }) {
  const control = useRef(crearControl("panel"));
  const plano = useConsulta(() => api.plano(idSede), [idSede], 10000, { sede: idSede });
  const mio = plano.datos?.find((x) => x.codigo === codigo);
  if (!plano.datos) return <div className="visor-cargando">Cargando plano 3D...</div>;
  return (
    <Suspense fallback={<div className="visor-cargando">Cargando plano 3D...</div>}>
      <Escena
        className="visor-3d-lienzo"
        espacios={plano.datos}
        control={control}
        resaltarId={mio?.id_espacio ?? null}
        pisoVisible={contarPisos(plano.datos) > 1 ? mio?.piso ?? null : null}
      />
    </Suspense>
  );
}

function ReservaActiva({
  reserva,
  ahora,
  minutos,
  onCambio,
  vehiculo,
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
  const [enEdificio, setEnEdificio] = useState(false);
  const deCerca = con3d && !!vehiculo && !enEdificio;
  const webgl = useMemo(soportaWebGL, []);
  const { plano2d } = useApariencia();
  const control = useRef(crearControl("panel"));
  const plano = useConsulta(() => api.plano(reserva.id_parqueadero), [reserva.id_parqueadero], 10000, { sede: reserva.id_parqueadero });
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
    <section className="reserva-activa" aria-label={`Reserva del espacio ${reserva.codigo_espacio}`}>
      <div className="reserva-tarjeta">
        <span className="tenue">Tu espacio reservado</span>
        <strong className="reserva-codigo">{reserva.codigo_espacio}</strong>
        <span className="reserva-sede">{reserva.sede}</span>
        <Placa placa={reserva.placa} tamano="md" />

        <div className="cuenta-regresiva" role="timer" aria-live="off">
          <span className={`cuenta-numero ${restante < 5 * 60000 ? "urgente" : ""}`}>{mmss(restante)}</span>
          <span className="tenue">para llegar (hasta las {horaCorta(reserva.fecha_fin)})</span>
          <span className="cuenta-barra"><span style={{ transform: `scaleX(${Math.max(0, restante / total)})` }} /></span>
        </div>
        <p className="reserva-nota">Al llegar, el operador digita tu placa y entras directo a tu espacio. Si no llegas a tiempo, el espacio se libera.</p>

        {error && <p className="alerta alerta-error" role="alert">{error}</p>}
        {confirmando ? (
          <div className="reserva-acciones">
            <span>¿Cancelar la reserva?</span>
            <button className="boton boton-secundario" onClick={() => setConfirmando(false)}>No</button>
            <button className="boton boton-peligro" onClick={cancelar}>Sí, cancelar</button>
          </div>
        ) : (
          <button className="boton boton-texto" onClick={() => setConfirmando(true)}>Cancelar reserva</button>
        )}
      </div>

      <div className={`visor-3d reserva-visor ${plano2d && plano.datos ? "reserva-visor-2d" : ""}`}>
        {con3d && vehiculo && (
          <>
            <VistaVehiculo
              className="vista-sobre"
              oculta={!deCerca}
              tipo={vehiculo.tipo}
              marca={vehiculo.marca}
              color={vehiculo.color}
              placa={vehiculo.placa}
              espacio={reserva.codigo_espacio}
              semilla={semillaDe(vehiculo.placa)}
              alFallar={alFallar3d}
            />
            <button className="boton boton-primario reserva-cambiar" onClick={() => setEnEdificio((x) => !x)}>
              {enEdificio ? "Ver mi vehículo" : "Ver en el edificio"}
            </button>
          </>
        )}
        {deCerca ? null : plano2d && plano.datos ? (
          <MapaEspacios espacios={plano.datos} resaltado={reserva.id_espacio} />
        ) : webgl && plano.datos ? (
          <Suspense fallback={<div className="visor-cargando">Cargando plano 3D...</div>}>
            <Escena
              className="visor-3d-lienzo"
              espacios={plano.datos}
              control={control}
              resaltarId={reserva.id_espacio}
              pisoVisible={contarPisos(plano.datos) > 1 ? plano.datos.find((e) => e.id_espacio === reserva.id_espacio)?.piso ?? null : null}
            />
          </Suspense>
        ) : (
          <div className="visor-cargando">Tu espacio es el {reserva.codigo_espacio}</div>
        )}
        {!plano2d && <p className="visor-ayuda">{deCerca ? "Arrastra para girar tu vehículo." : "Tu espacio es el que parpadea en azul. Arrastra para girar el plano."}</p>}
      </div>
    </section>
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
