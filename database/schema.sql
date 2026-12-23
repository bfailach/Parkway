-- Los scripts están en UTF-8. En Windows, psql usa por defecto la
-- codificación de la consola (WIN1252) y dañaría las tildes ("BogotÃ¡").
SET client_encoding = 'UTF8';

-- =====================================================================
-- Parkway (STGP) - Sistema Transaccional para la Gestión de Parqueaderos
-- Script de creación de base de datos y estructura de tablas
-- Ejecutar como superusuario o un rol con permiso CREATEDB.
-- Ejemplo de uso:
--   createdb parkway
--   psql -d parkway -f schema.sql

-- ---------------------------------------------------------------------
-- Extensiones necesarias
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto; -- soporte para hash de contraseñas si se requiere en backend

-- ---------------------------------------------------------------------
-- Limpieza (solo para entornos de desarrollo / recreación del esquema)
-- ---------------------------------------------------------------------
-- Tablas de las migraciones de la arquitectura distribuida y normativa (se vuelven a crear con
-- migracion_distribuida.sql, migracion_normativa.sql y migracion_recuperacion.sql).
DROP TABLE IF EXISTS recuperacion_contrasena CASCADE;
DROP TABLE IF EXISTS reclamo CASCADE;
DROP TABLE IF EXISTS evento_outbox CASCADE;
DROP TABLE IF EXISTS consentimiento_datos CASCADE;
DROP TABLE IF EXISTS tope_tarifario CASCADE;
DROP TABLE IF EXISTS modelo_pronostico CASCADE;
DROP TABLE IF EXISTS prediccion_ocupacion CASCADE;
DROP TABLE IF EXISTS comprobante CASCADE;
DROP TABLE IF EXISTS pago CASCADE;
DROP TABLE IF EXISTS registro_estacionamiento CASCADE;
DROP TABLE IF EXISTS reserva CASCADE;
DROP TABLE IF EXISTS tarifa CASCADE;
DROP TABLE IF EXISTS horario CASCADE;
DROP TABLE IF EXISTS operador_parqueadero CASCADE;
DROP SEQUENCE IF EXISTS seq_bicicleta;
DROP SEQUENCE IF EXISTS seq_comprobante;
DROP TABLE IF EXISTS espacio CASCADE;
DROP TABLE IF EXISTS vehiculo CASCADE;
DROP TABLE IF EXISTS parqueadero CASCADE;
DROP TABLE IF EXISTS tipo_vehiculo CASCADE;
DROP TABLE IF EXISTS transaccion CASCADE;
DROP TABLE IF EXISTS usuario CASCADE;

-- =====================================================================
-- Tabla: usuario
-- Implementa la jerarquía Usuario/Cliente/Operador/Administrador con la
-- estrategia de tabla única (rol como discriminador; turno solo aplica
-- a operadores y administradores).
-- =====================================================================
CREATE TABLE usuario (
    id_usuario         SERIAL PRIMARY KEY,
    nombre             VARCHAR(100)  NOT NULL,
    documento          VARCHAR(20)   UNIQUE,
    correo             VARCHAR(120)  UNIQUE NOT NULL,
    telefono           VARCHAR(20),
    contrasena_hash    VARCHAR(255)  NOT NULL,
    rol                VARCHAR(15)   NOT NULL
        CHECK (rol IN ('CLIENTE', 'OPERADOR', 'ADMINISTRADOR')),
    turno              VARCHAR(20)   NULL,
    estado             VARCHAR(10)   NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO', 'INACTIVO', 'BLOQUEADO')),
    fecha_creacion     TIMESTAMP     NOT NULL DEFAULT now(),
    -- Preferencias del usuario, por ejemplo las notificaciones del cliente.
    preferencias       JSONB         NOT NULL DEFAULT '{}'::jsonb
);

-- =====================================================================
-- Tabla: tipo_vehiculo (catálogo)
-- =====================================================================
CREATE TABLE tipo_vehiculo (
    id_tipo    SMALLSERIAL PRIMARY KEY,
    nombre     VARCHAR(30) NOT NULL UNIQUE
);

-- =====================================================================
-- Tabla: parqueadero (sede)
-- =====================================================================
CREATE TABLE parqueadero (
    id_parqueadero    SERIAL PRIMARY KEY,
    nombre            VARCHAR(80)  NOT NULL UNIQUE,
    direccion         VARCHAR(150),
    ciudad            VARCHAR(60)  NOT NULL DEFAULT 'Bogotá',
    latitud           NUMERIC(9, 6) CHECK (latitud BETWEEN -90 AND 90),
    longitud          NUMERIC(9, 6) CHECK (longitud BETWEEN -180 AND 180),
    capacidad_total   INT NOT NULL CHECK (capacidad_total > 0),
    -- Cantidad de pisos del edificio (1 = parqueadero a nivel).
    pisos             SMALLINT NOT NULL DEFAULT 1 CHECK (pisos BETWEEN 1 AND 6)
);

-- =====================================================================
-- Tabla: horario
-- Horario de atención de cada sede por día de la semana (ISO: 1 = lunes,
-- 7 = domingo). Un día sin fila es un día cerrado. La hora de cierre
-- puede ser 24:00 para atender hasta la medianoche.
-- =====================================================================
CREATE TABLE horario (
    id_parqueadero  INT NOT NULL REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    dia             SMALLINT NOT NULL CHECK (dia BETWEEN 1 AND 7),
    abre            TIME NOT NULL,
    cierra          TIME NOT NULL,
    PRIMARY KEY (id_parqueadero, dia),
    CHECK (cierra > abre)
);

-- =====================================================================
-- Tabla: operador_parqueadero
-- Sedes en las que puede trabajar cada operador. El administrador tiene
-- acceso a todas sin necesidad de filas aquí.
-- =====================================================================
CREATE TABLE operador_parqueadero (
    id_usuario      INT NOT NULL REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    id_parqueadero  INT NOT NULL REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    PRIMARY KEY (id_usuario, id_parqueadero)
);

-- =====================================================================
-- Tabla: vehiculo
-- =====================================================================
CREATE TABLE vehiculo (
    placa       VARCHAR(10) PRIMARY KEY,
    id_tipo     SMALLINT NOT NULL REFERENCES tipo_vehiculo (id_tipo),
    id_cliente  INT NULL REFERENCES usuario (id_usuario),
    marca       VARCHAR(40),
    color       VARCHAR(20)
);

CREATE INDEX idx_vehiculo_cliente ON vehiculo (id_cliente);

-- Las bicicletas no tienen placa: al registrarlas reciben un código único
-- BICI001, BICI002... tomado de esta secuencia.
CREATE SEQUENCE seq_bicicleta START 1;
-- Número consecutivo de los comprobantes: PKW-2026-000001.
CREATE SEQUENCE seq_comprobante START 1;

-- =====================================================================
-- Tabla: espacio
-- version: columna para control optimista en operaciones administrativas
-- =====================================================================
CREATE TABLE espacio (
    id_espacio      SERIAL PRIMARY KEY,
    id_parqueadero  INT NOT NULL REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    id_tipo         SMALLINT NOT NULL REFERENCES tipo_vehiculo (id_tipo),
    codigo          VARCHAR(10) NOT NULL,
    -- Piso donde está el espacio. En los pisos 2 en adelante el código lleva
    -- el número del piso: 2A-01 es el automóvil 01 del piso 2.
    piso            SMALLINT NOT NULL DEFAULT 1 CHECK (piso BETWEEN 1 AND 6),
    estado          VARCHAR(18) NOT NULL DEFAULT 'LIBRE'
        CHECK (estado IN ('LIBRE', 'RESERVADO', 'OCUPADO', 'FUERA_DE_SERVICIO')),
    version         INT NOT NULL DEFAULT 0,
    UNIQUE (id_parqueadero, codigo)
);

CREATE INDEX idx_espacio_parqueadero_estado ON espacio (id_parqueadero, estado);
CREATE INDEX idx_espacio_asignacion ON espacio (id_parqueadero, id_tipo, piso, codigo) WHERE estado = 'LIBRE';

-- =====================================================================
-- Tabla: tarifa
-- Cada sede tiene sus tarifas. Restricción: una sola tarifa activa por
-- sede y tipo de vehículo. Al cambiar una tarifa, la anterior queda
-- inactiva y los registros que la usaron la conservan.
-- =====================================================================
CREATE TABLE tarifa (
    id_tarifa       SERIAL PRIMARY KEY,
    id_parqueadero  INT NOT NULL REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    id_tipo         SMALLINT NOT NULL REFERENCES tipo_vehiculo (id_tipo),
    valor_hora      NUMERIC(10, 2) NOT NULL CHECK (valor_hora >= 0),
    valor_fraccion  NUMERIC(10, 2) NOT NULL CHECK (valor_fraccion >= 0),
    valor_dia       NUMERIC(10, 2) NOT NULL CHECK (valor_dia >= 0),
    vigente_desde   DATE NOT NULL DEFAULT CURRENT_DATE,
    activa          BOOLEAN NOT NULL DEFAULT true
);

-- Índice único parcial: solo una tarifa activa por sede y tipo de vehículo
CREATE UNIQUE INDEX ux_tarifa_activa_por_tipo
    ON tarifa (id_parqueadero, id_tipo)
    WHERE activa = true;

-- =====================================================================
-- Tabla: reserva
-- =====================================================================
CREATE TABLE reserva (
    id_reserva    SERIAL PRIMARY KEY,
    id_cliente    INT NOT NULL REFERENCES usuario (id_usuario),
    id_espacio    INT NOT NULL REFERENCES espacio (id_espacio),
    placa         VARCHAR(10) NOT NULL REFERENCES vehiculo (placa),
    fecha_inicio  TIMESTAMP NOT NULL,
    fecha_fin     TIMESTAMP NOT NULL,
    estado        VARCHAR(12) NOT NULL DEFAULT 'ACTIVA'
        CHECK (estado IN ('ACTIVA', 'CUMPLIDA', 'CANCELADA', 'EXPIRADA')),
    CHECK (fecha_fin > fecha_inicio)
);

CREATE INDEX idx_reserva_espacio_estado ON reserva (id_espacio, estado);
CREATE INDEX idx_reserva_cliente ON reserva (id_cliente);

-- =====================================================================
-- Tabla: registro_estacionamiento
-- Índices únicos parciales: solo un registro ABIERTO por placa y por
-- espacio (impiden doble ocupación / doble ingreso).
-- =====================================================================
CREATE TABLE registro_estacionamiento (
    id_registro           SERIAL PRIMARY KEY,
    placa                 VARCHAR(10) NOT NULL REFERENCES vehiculo (placa),
    id_espacio            INT NOT NULL REFERENCES espacio (id_espacio),
    id_tarifa             INT NULL REFERENCES tarifa (id_tarifa),
    id_reserva            INT NULL UNIQUE REFERENCES reserva (id_reserva),
    id_operador_ingreso   INT NOT NULL REFERENCES usuario (id_usuario),
    id_operador_salida    INT NULL REFERENCES usuario (id_usuario),
    fecha_ingreso         TIMESTAMP NOT NULL DEFAULT now(),
    fecha_salida          TIMESTAMP NULL,
    minutos               INT NULL,
    valor_calculado       NUMERIC(10, 2) NULL,
    estado                VARCHAR(12) NOT NULL DEFAULT 'ABIERTO'
        CHECK (estado IN ('ABIERTO', 'CERRADO')),
    CHECK (fecha_salida IS NULL OR fecha_salida > fecha_ingreso)
);

-- Un solo registro ABIERTO por placa
CREATE UNIQUE INDEX ux_registro_abierto_por_placa
    ON registro_estacionamiento (placa)
    WHERE estado = 'ABIERTO';

-- Un solo registro ABIERTO por espacio
CREATE UNIQUE INDEX ux_registro_abierto_por_espacio
    ON registro_estacionamiento (id_espacio)
    WHERE estado = 'ABIERTO';

CREATE INDEX idx_registro_placa ON registro_estacionamiento (placa);
CREATE INDEX idx_registro_salida ON registro_estacionamiento (fecha_salida) WHERE estado = 'CERRADO';

-- =====================================================================
-- Tabla: pago
-- referencia_externa: única, sirve como clave de idempotencia frente a
-- la pasarela de pagos.
-- =====================================================================
CREATE TABLE pago (
    id_pago             SERIAL PRIMARY KEY,
    id_registro         INT NOT NULL REFERENCES registro_estacionamiento (id_registro),
    id_operador         INT NOT NULL REFERENCES usuario (id_usuario),
    monto               NUMERIC(10, 2) NOT NULL CHECK (monto > 0),
    metodo              VARCHAR(15) NOT NULL
        CHECK (metodo IN ('EFECTIVO', 'TARJETA', 'TRANSFERENCIA')),
    -- Número de aprobación del datáfono o referencia de la transferencia.
    -- Único por medio de pago: el mismo pago externo no se registra dos
    -- veces (idempotencia).
    referencia_externa  VARCHAR(60),
    -- Solo efectivo: lo que entregó el cliente y el cambio.
    recibido            NUMERIC(10, 2) NULL,
    cambio              NUMERIC(10, 2) NULL,
    estado              VARCHAR(12) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'ANULADO')),
    fecha_pago          TIMESTAMP NOT NULL DEFAULT now(),
    -- Anulación: el pago no se borra; queda ANULADO con su motivo.
    motivo_anulacion    VARCHAR(300) NULL,
    id_anulado_por      INT NULL REFERENCES usuario (id_usuario),
    fecha_anulacion     TIMESTAMP NULL,
    CONSTRAINT uq_pago_referencia UNIQUE (metodo, referencia_externa),
    CHECK (metodo = 'EFECTIVO' OR referencia_externa IS NOT NULL),
    CHECK (recibido IS NULL OR recibido >= monto),
    CHECK ((estado = 'ANULADO') = (fecha_anulacion IS NOT NULL))
);

CREATE INDEX idx_pago_registro ON pago (id_registro);
CREATE INDEX idx_pago_fecha ON pago (fecha_pago);
-- Un registro tiene a lo sumo un pago aprobado. Si se anula, se puede
-- cobrar de nuevo con otro pago.
CREATE UNIQUE INDEX ux_pago_aprobado_por_registro ON pago (id_registro) WHERE estado = 'APROBADO';

-- =====================================================================
-- Tabla: comprobante
-- =====================================================================
CREATE TABLE comprobante (
    id_comprobante  SERIAL PRIMARY KEY,
    id_pago         INT NOT NULL UNIQUE REFERENCES pago (id_pago),
    numero          VARCHAR(20) NOT NULL UNIQUE,
    fecha_emision   TIMESTAMP NOT NULL DEFAULT now(),
    total           NUMERIC(10, 2) NOT NULL CHECK (total > 0)
);

-- =====================================================================
-- Tabla: transaccion (bitácora del Gestor de Transacciones)
-- =====================================================================
CREATE TABLE transaccion (
    id_transaccion   BIGSERIAL PRIMARY KEY,
    id_usuario       INT NOT NULL REFERENCES usuario (id_usuario),
    tipo_operacion   VARCHAR(30) NOT NULL,
    entidad          VARCHAR(40) NOT NULL,
    id_entidad       VARCHAR(20),
    estado           VARCHAR(12) NOT NULL
        CHECK (estado IN ('INICIADA', 'CONFIRMADA', 'REVERTIDA')),
    fecha_inicio     TIMESTAMP NOT NULL DEFAULT now(),
    fecha_fin        TIMESTAMP NULL,
    detalle          JSONB
);

CREATE INDEX idx_transaccion_usuario ON transaccion (id_usuario);
CREATE INDEX idx_transaccion_entidad ON transaccion (entidad, id_entidad);

-- Predicciones de ocupación: pronóstico de 24 horas y red neuronal.
-- modelo = 'MLP' (red neuronal, próxima hora) o 'PROPHET' (curva de 24 horas).
CREATE TABLE IF NOT EXISTS prediccion_ocupacion (
    id_prediccion       BIGSERIAL PRIMARY KEY,
    id_parqueadero      INT NOT NULL REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    id_tipo             SMALLINT NULL REFERENCES tipo_vehiculo (id_tipo),
    fecha_hora          TIMESTAMP NOT NULL,
    ocupacion_estimada  NUMERIC(5, 4) NOT NULL CHECK (ocupacion_estimada BETWEEN 0 AND 1),
    ocupacion_actual    NUMERIC(5, 4) NULL,
    limite_inferior     NUMERIC(5, 4) NULL,
    limite_superior     NUMERIC(5, 4) NULL,
    modelo              VARCHAR(10) NOT NULL CHECK (modelo IN ('MLP', 'PROPHET')),
    creada              TIMESTAMP NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_prediccion
    ON prediccion_ocupacion (id_parqueadero, (COALESCE(id_tipo, 0)), fecha_hora, modelo);

-- Último entrenamiento de Prophet por sede (sección 13 del documento
-- maestro). El script ia/pronostico_prophet.py la actualiza cada noche; la
-- API la usa para decir de cuándo es el pronóstico y qué tan preciso es.
-- fuente = REAL si hubo ocho semanas de registros, SIMULADA si no.
CREATE TABLE IF NOT EXISTS modelo_pronostico (
    id_parqueadero  INT PRIMARY KEY REFERENCES parqueadero (id_parqueadero) ON DELETE CASCADE,
    modelo          VARCHAR(10)  NOT NULL DEFAULT 'PROPHET',
    entrenado       TIMESTAMP    NOT NULL,
    fuente          VARCHAR(10)  NOT NULL CHECK (fuente IN ('REAL', 'SIMULADA')),
    semanas         SMALLINT     NOT NULL,
    mape            NUMERIC(6, 2),
    mae_pp          NUMERIC(6, 2),
    cobertura       NUMERIC(5, 2),
    intervalo       NUMERIC(3, 2) NOT NULL
);

-- =====================================================================
-- Actualización en tiempo real
-- Cada cambio de estado de un espacio, y cada espacio que se crea o se
-- quita, avisa por el canal parkway_espacios con el número de la sede.
-- PostgreSQL entrega el aviso solo cuando la transacción hace COMMIT; si
-- se revierte, no se envía nada. Dentro de una transacción junta los
-- avisos iguales, así que crear una sede de 800 espacios envía uno solo.
-- El backend escucha el canal (LISTEN) y lo reenvía por WebSocket.
-- =====================================================================
CREATE OR REPLACE FUNCTION notificar_cambio_espacio() RETURNS trigger AS $$
DECLARE
    sede INT;
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.estado IS NOT DISTINCT FROM NEW.estado THEN
        RETURN NULL;
    END IF;
    sede := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_parqueadero ELSE NEW.id_parqueadero END;
    PERFORM pg_notify('parkway_espacios', json_build_object('sede', sede)::text);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_espacio_tiempo_real ON espacio;
CREATE TRIGGER tr_espacio_tiempo_real
    AFTER INSERT OR DELETE OR UPDATE OF estado ON espacio
    FOR EACH ROW EXECUTE FUNCTION notificar_cambio_espacio();

-- =====================================================================
-- Fin del script de estructura
-- =====================================================================
