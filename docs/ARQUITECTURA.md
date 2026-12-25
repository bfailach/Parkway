# Arquitectura distribuida

Este manual explica cómo levantar Parkway como sistema distribuido con
Docker Compose, cómo comprobar que funciona y cómo reproducir las pruebas de
tolerancia a fallos.

## Mecanismos

![Arquitectura distribuida](diagramas/arquitectura.png)

| Mecanismo | Dónde está | Qué resuelve |
|---|---|---|
| API Gateway con balanceo y relevo | `despliegue/gateway/nginx.conf` | Un punto de entrada; si una réplica cae, la otra atiende |
| Réplicas sin estado | `docker-compose.yml` (`api1`, `api2`) | La sesión viaja en el token; cualquier réplica atiende cualquier petición |
| Patrón outbox | `backend/src/distribuido/outbox.ts`, `database/migracion_distribuida.sql` | El evento se guarda en la misma transacción del negocio y no se pierde si RabbitMQ cae |
| Bus de eventos | RabbitMQ, exchange `parkway.eventos` | Comunicación asíncrona y desacoplada entre servicios |
| Microservicio de eventos | `servicios/eventos` | Consumidor idempotente con cola de mensajes muertos y base propia |
| Bloqueo distribuido, caché y liderazgo | `backend/src/distribuido/redis.ts` | Serializa operaciones sobre la misma placa entre nodos y reparte las consultas públicas |
| Circuit breaker | `backend/src/distribuido/circuitBreaker.ts` | Aísla a Redis o RabbitMQ cuando fallan, sin detener el sistema |
| JWT ES256 y JWKS | `backend/src/distribuido/llaves.ts`, `/.well-known/jwks.json` | Otros servicios verifican los tokens sin conocer ningún secreto |
| Réplica de PostgreSQL | `despliegue/postgres` | Copia en espera para relevo manual; la API responde 503 mientras la base no está |

Todo se activa con variables de entorno (`REDIS_URL`, `RABBITMQ_URL`,
`OUTBOX_HABILITADO`, `JWT_PRIVATE_KEY_FILE`). Sin ellas, el backend funciona
en un solo nodo.

## 1. Requisitos

| Recurso | Mínimo | Recomendado |
|---|---|---|
| Sistema operativo | Windows 10/11 con WSL 2, macOS 12 o Linux | — |
| Software | Docker Desktop 4.x (Docker Engine 24+ y Compose v2), Git | Node.js 22 para correr las pruebas |
| CPU | 2 núcleos | 4 núcleos |
| Memoria | 4 GB libres para Docker | 8 GB |
| Disco | 5 GB (imágenes, incluida la de Prophet) | 10 GB |
| Red | Acceso a Docker Hub y a npm la primera vez | — |

## 2. Componentes y puertos

| Contenedor | Imagen | Puerto interno | Publicado en el equipo | Función |
|---|---|---|---|---|
| `gateway` | nginx:1.27-alpine | 80 | **8080** | Punto único de entrada, balanceo, failover, límites |
| `api1`, `api2` | construida con `Dockerfile` | 3000 | — | Backend (API REST, WebSocket y aplicación web) |
| `eventos` (×2) | `servicios/eventos/Dockerfile` | 4000 | — | Consumidor de eventos y resumen por sede |
| `postgres-primario` | postgres:16-alpine | 5432 | — | Base transaccional (escrituras) |
| `postgres-replica` | postgres:16-alpine | 5432 | — | Réplica en espera (streaming) |
| `redis` | redis:7-alpine | 6379 | — | Bloqueos, caché y liderazgo |
| `rabbitmq` | rabbitmq:3.13-management-alpine | 5672 / 15672 | **15672** | Bus de eventos y consola web |
| `ia` | `ia/Dockerfile` | — | — | Pronóstico de ocupación (Prophet) |

Solo el gateway y la consola de RabbitMQ quedan expuestos. Los demás nodos se
comunican por la red interna `interna` de Docker.

## 3. Variables de configuración

Docker Compose toma los valores de un archivo `.env` en la raíz del
repositorio. Todas tienen un valor por defecto para uso local; en cualquier
otro entorno deben cambiarse.

| Variable | Por defecto | Uso |
|---|---|---|
| `POSTGRES_PASSWORD` | `parkway-local` | Contraseña de PostgreSQL |
| `REPLICACION_PASSWORD` | `replica-local` | Usuario `replicador` de la réplica |
| `RABBITMQ_USER` / `RABBITMQ_PASSWORD` | `parkway` / `parkway-local` | Acceso a RabbitMQ y a su consola |
| `QR_MINUTOS` | `2` | Vigencia del QR de entrada; la pantalla del operador lo renueva sola |
| `PUBLIC_URL` | (la del gateway) | Dirección pública que se pone en el enlace del QR |
| `GOOGLE_CLIENT_ID` | Client ID del proyecto | Activa Google y deja la creación de cuentas solo con Google; vacío lo oculta y vuelve el formulario con contraseña |
| `CUENTAS_PRUEBA` | `true` | Usuarios de ejemplo, con contraseñas publicadas. Con `false` no se muestran y se desactivan al arrancar |
| `MIGRAR_AL_INICIAR` | `true` | Aplica `migracion_distribuida.sql`, `migracion_normativa.sql`, `migracion_recuperacion.sql`, `migracion_integridad.sql` y `migracion_verificacion.sql` al arrancar, una vez por versión |

Con la llave ES256 configurada, el backend **solo** acepta tokens ES256. Un token
HS256 se rechaza aunque su secreto coincida, y si el archivo de la llave falta el
servidor no arranca. La consola de RabbitMQ solo se abre desde el mismo equipo
(`127.0.0.1:15672`).

Variables del backend que activan la parte distribuida (ya vienen en el
`docker-compose.yml`). Sin ellas el backend funciona como un solo nodo:

| Variable | Valor en el clúster | Efecto |
|---|---|---|
| `NODO_ID` | `api1`, `api2` | Nombre de la réplica (cabecera `X-Parkway-Nodo`) |
| `REDIS_URL` | `redis://redis:6379` | Bloqueo distribuido, caché y liderazgo |
| `RABBITMQ_URL` | `amqp://…@rabbitmq:5672` | Publicación de eventos |
| `OUTBOX_HABILITADO` | `true` | Guarda los eventos en `evento_outbox` |
| `JWT_PRIVATE_KEY_FILE` | `/run/secrets/jwt_es256` | Firma ES256 y publicación del JWKS |

## 4. Instalación paso a paso

```bash
git clone https://github.com/bfailach/Parkway.git
cd Parkway

# 1. Llave privada ES256 para firmar los tokens (una sola vez).
#    En Windows, ejecútelo desde Git Bash o WSL.
./despliegue/generar-llaves.sh

# 2. Construir las imágenes y levantar los 10 contenedores.
docker compose up -d --build

# 3. Ver el estado. Espere a que postgres-primario y rabbitmq digan "healthy".
docker compose ps
```

La primera vez, `postgres-primario` crea las tablas y carga `seed.sql`,
`demo.sql`, `migracion_distribuida.sql`, `migracion_normativa.sql`, `migracion_recuperacion.sql`, `migracion_integridad.sql` y `migracion_verificacion.sql` (unos 30 a 60 s). La réplica se
copia sola del primario cuando este está listo.

Abra <http://localhost:8080>. Usuarios de prueba:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@parkway.test | Admin123* |
| Operador | operador1@parkway.test | Operador123* |
| Cliente | cliente1@parkway.test | Cliente123* |

## 5. Comprobar que el sistema está distribuido

```bash
# ¿Qué réplica atiende cada petición? (alterna entre api1 y api2)
for i in 1 2 3 4; do curl -s -D - -o /dev/null http://localhost:8080/api/health | grep -i x-parkway-nodo; done

# Estado del nodo y sus dependencias: base, réplica, Redis, RabbitMQ, outbox
curl -s http://localhost:8080/api/salud/distribuida

# Llave pública de firma de los tokens
curl -s http://localhost:8080/.well-known/jwks.json

# Servicio de eventos
curl -s http://localhost:8080/eventos/salud
```

Consola de RabbitMQ: <http://localhost:15672> (usuario `parkway`). En
**Queues** aparecen `eventos.proyeccion` y su cola de mensajes muertos
`eventos.proyeccion.dlq`.

Réplica de la base:

```bash
docker compose exec postgres-primario psql -U postgres -c "select application_name, state, replay_lag from pg_stat_replication"
docker compose exec postgres-replica  psql -U postgres -d parkway -c "select pg_is_in_recovery(), count(*) from registro_estacionamiento"
```

## 6. Pruebas

Desde la carpeta `backend`, con Node.js 22 (`npm ci` la primera vez):

```bash
npm test                                   # 78 pruebas unitarias
npm run test:integracion                   # 63 pruebas de integración (PostgreSQL local, base parkway_test)
API_URL=http://localhost:8080/api npx tsx scripts/pruebaConcurrencia.ts   # 50 ingresos sobre 10 espacios
API_URL=http://localhost:8080/api npx tsx scripts/pruebaCarga.ts 100 60   # 100 usuarios, 60 s
# 11 escenarios distribuidos. Requiere haber corrido antes la de concurrencia.
# Los de fallos detienen y reinician contenedores con docker compose.
API_URL=http://localhost:8080 npx tsx scripts/pruebaDistribuida.ts integracion
API_URL=http://localhost:8080 npx tsx scripts/pruebaDistribuida.ts fallos
```

El gateway limita a 30 peticiones por segundo por IP (10 por minuto en el
inicio de sesión). Las pruebas de carga simulan cientos de usuarios desde un
solo equipo; si se lanzan desde fuera del gateway recibirán 429. En ese caso,
ejecútelas dentro de la red de Docker o suba temporalmente el límite en
`despliegue/gateway/nginx.conf`.

## 7. Simular fallos a mano

| Qué probar | Comando | Qué debe pasar |
|---|---|---|
| Caída de una réplica | `docker compose kill api1` | La aplicación sigue funcionando; las respuestas salen de `api2` |
| Recuperación | `docker compose start api1` | El gateway vuelve a enviarle tráfico en pocos segundos |
| Caída de Redis | `docker compose stop redis` | Ingresos y salidas siguen; `/api/salud/distribuida` muestra el circuito ABIERTO |
| Caída de RabbitMQ | `docker compose stop rabbitmq` | Ingresos y salidas siguen; `eventosPendientes` crece en el outbox |
| Vuelta de RabbitMQ | `docker compose start rabbitmq` | Los pendientes se publican y `eventosPendientes` vuelve a 0 |
| Caída del primario | `docker compose stop postgres-primario` | La API responde 503 con `Retry-After`; al iniciarlo se recupera sola |
| Promoción de la réplica | `docker compose exec -u postgres postgres-replica pg_ctl promote -D /var/lib/postgresql/data` | La réplica acepta escrituras. Para usarla, cambie `DB_HOST` de `api1` y `api2` a `postgres-replica` y ejecute `docker compose up -d api1 api2` |

## 8. Base de datos existente (sin Docker)

Si la base ya existe, el backend aplica las
migraciones solo al arrancar: guarda la huella de cada archivo en la tabla
`migracion_aplicada` y usa un candado de PostgreSQL para que dos réplicas no
lo hagan a la vez. Para aplicarlas a mano (solo agregan tablas y columnas):

```bash
psql "$DATABASE_URL" -f database/migracion_distribuida.sql   # outbox de eventos
psql "$DATABASE_URL" -f database/migracion_normativa.sql     # topes, autorizaciones, verificación QR, reclamos, Google
```

Las tarifas de bicicleta de una base creada antes de este cambio ($1.000 la
hora) superan el tope de $600. `GET /api/topes-tarifarios/revision` las
lista; el administrador las corrige desde *Sedes*.

## 9. Detener y limpiar

```bash
docker compose down        # detiene y conserva los datos
docker compose down -v     # detiene y borra los volúmenes (la base vuelve a cargarse al subir)
```

## 10. Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `secret jwt_es256: file not found` | Falta la llave. Ejecute `./despliegue/generar-llaves.sh`. |
| El gateway no inicia: `host not found in upstream api1` | El gateway arrancó antes que las réplicas. `docker compose up -d gateway`. |
| `firmaTokens: HS256` en `/api/salud/distribuida` | La llave no se montó. Revise que `despliegue/secretos/jwt_es256.pem` exista y sea legible. |
| La réplica reinicia en bucle | El primario no había terminado de cargar. `docker compose restart postgres-replica`. Si persiste: `docker compose down -v` y subir de nuevo. |
| `postgres-primario` queda *unhealthy* en Windows | Los scripts quedaron con fin de línea CRLF. Con la versión actual (`.gitattributes`) basta con `docker compose down -v`, `git pull`, borrar `despliegue/postgres/*.sh` y `database/*.sql`, `git checkout -- despliegue database` y volver a levantar. |
| `origin_mismatch` al entrar con Google | El origen no está en *Orígenes autorizados de JavaScript* del Client ID en Google Cloud. Agregue la URL exacta (por ejemplo `http://localhost:8080`). |
| Puerto 8080 ocupado | Cambie `"8080:80"` por otro puerto en `docker-compose.yml`. |
