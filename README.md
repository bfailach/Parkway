<p align="center">
  <img src="docs/imagenes/portada.svg" alt="Parkway — Parquea sin dar vueltas" width="100%">
</p>

<p align="center">
  <strong>Cupos, reservas y cobro de parqueaderos en tiempo real.</strong><br>
  El conductor sabe si hay espacio antes de llegar y la portería registra cada visita en segundos.
</p>

<p align="center">
  <a href="https://github.com/bfailach/Parkway/releases/latest"><img alt="Última versión" src="https://img.shields.io/github/v/release/bfailach/Parkway?style=flat-square&color=2f7bea&label=versi%C3%B3n"></a>
  <a href="https://github.com/bfailach/Parkway/actions/workflows/pruebas.yml"><img alt="Pruebas" src="https://img.shields.io/github/actions/workflow/status/bfailach/Parkway/pruebas.yml?branch=main&style=flat-square&label=pruebas"></a>
  <a href="LICENSE"><img alt="Licencia: todos los derechos reservados" src="https://img.shields.io/badge/licencia-derechos%20reservados-f5c518?style=flat-square"></a>
  <img alt="Android 8 o superior" src="https://img.shields.io/badge/Android-8%2B-34a853?style=flat-square&logo=android&logoColor=white">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-087ea4?style=flat-square&logo=react&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D-222831?style=flat-square&logo=threedotjs&logoColor=white">
  <img alt="PostgreSQL 14 o superior" src="https://img.shields.io/badge/PostgreSQL-14%2B-4169e1?style=flat-square&logo=postgresql&logoColor=white">
</p>

<p align="center">
  <a href="https://github.com/bfailach/Parkway/releases/latest"><strong>Descargar para Android</strong></a> ·
  <a href="#funciones">Funciones</a> ·
  <a href="#primeros-pasos">Primeros pasos</a> ·
  <a href="#cómo-funciona-una-visita">Cómo funciona</a> ·
  <a href="#desarrollo">Desarrollo</a> ·
  <a href="#documentación">Documentación</a>
</p>

<p align="center">
  <img src="docs/imagenes/demo.webp" alt="Recorrido por la portada de Parkway: un carro llega a la maqueta 3D, la placa abre la barrera, recibe un espacio, paga y se ven los cupos libres" width="100%">
</p>

## Acerca de

En la mayoría de parqueaderos el conductor llega sin saber si hay cupo, y el personal lleva las entradas y salidas en planillas o de memoria. El resultado son filas, espacios asignados dos veces y una disponibilidad que nadie conoce con certeza.

Parkway centraliza ese control. Muestra los cupos libres de cada sede, registra ingresos y salidas con el cobro calculado, recibe reservas y deja cada operación en una bitácora. Cada sede se ve como una maqueta 3D donde los vehículos entran y salen en el momento.

Las reglas importantes (espacios, tarifas, pagos y permisos) se aplican en el servidor y en la base de datos, así que un espacio no se puede ocupar dos veces.

## Funciones

<p align="center">
  <img src="docs/imagenes/roles.svg" alt="Un panel para cada rol: visitante, cliente, operador y administrador, con sus pantallas" width="100%">
</p>

<details>
<summary><strong>Qué puede hacer cada rol</strong></summary>

| Rol | Funciones |
| --- | --- |
| Visitante | Ver los cupos libres por sede, el recorrido de cómo funciona y calcular el cobro. |
| Cliente | Crear su cuenta, registrar sus vehículos (las bicicletas reciben un código BICI) y ver en qué sede y espacio está cada uno, reservar un espacio por 30 minutos dentro del horario de la sede, ver su vehículo dentro con el valor acumulado, configurar avisos de tiempo y dinero y consultar su historial. |
| Operador | Registrar ingresos y salidas en las sedes que tiene asignadas, y cobrar la salida en efectivo, tarjeta o transferencia con su comprobante. Al digitar una placa conocida, el formulario trae la marca y el color guardados. Ve las reservas en camino, los vehículos dentro, el plano 3D y 2D y el historial con filtros. |
| Administrador | Todo lo del operador en todas las sedes, más la creación y edición de sedes (espacios, tarifas, horario, espacios fuera de servicio y operadores), el cierre de caja, la anulación de pagos con su motivo, la gestión de usuarios (crear, editar, asignar turno y sedes, inactivar), los reportes con exportación a CSV y la bitácora de transacciones. |

</details>

<details>
<summary><strong>Todas las funciones</strong></summary>

- Inicio de sesión con JWT, control de acceso por rol, creación de cuenta de cliente e inicio de sesión con Google.
- Cupos libres por sede y tipo de vehículo, con plano 3D y 2D, filtro por piso y animación de ingresos y salidas.
- Registro de ingreso con asignación automática de espacio, por placa o con el QR de la portería.
- Registro de salida con cálculo de permanencia y tarifa, y pago en efectivo, tarjeta o transferencia con comprobante de número único.
- Anulación de pagos con motivo, nuevo cobro y corrección de vehículos mal registrados, con reclamos del cliente.
- Reservas de 30 minutos dentro del horario de la sede, con vista del operador.
- Actualización en tiempo real por WebSocket, sin recargar la página.
- Avisos para el personal y el cliente, en la página y como notificaciones del sistema.
- Historial de entradas y salidas con filtros, y totales del día.
- Reportes de ocupación por franja horaria, rotación por espacio e ingresos por periodo y sede, exportables a CSV.
- Bitácora de transacciones con filtros por usuario, operación, entidad, resultado y fecha.
- Gestión de sedes (pisos, espacios, tarifas, horario, espacios fuera de servicio y operadores) y de usuarios.
- Topes tarifarios del Decreto 026 de 2026 y autorización de datos personales (Ley 1581 de 2012).
- Predicción de ocupación: próximas 24 horas con Prophet y la hora siguiente corregida por una red neuronal.
- Accesibilidad: tamaño del texto, alto contraste, movimiento reducido, letra de lectura fácil, símbolos de estado en el plano y plano 2D en lugar del 3D.

</details>

<details>
<summary><strong>Capturas</strong> (con datos de demostración)</summary>

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/18_disponibilidad.jpg" alt="Disponibilidad de la sede con cupos por tipo de vehículo y la ocupación esperada"><br><sub><b>Disponibilidad.</b> Cupos por tipo de vehículo y ocupación esperada.</sub></td>
    <td width="50%"><img src="docs/capturas/14_ingreso.jpg" alt="Registro de ingreso con la placa y el tiquete que indica el espacio asignado"><br><sub><b>Registrar ingreso.</b> Placa, tipo de vehículo y tiquete con el espacio.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/37_filtro_piso.jpg" alt="Maqueta 3D de la sede con el filtro por piso"><br><sub><b>Plano 3D.</b> La sede completa o piso por piso.</sub></td>
    <td><img src="docs/capturas/49_salida_pago.jpg" alt="Salida de un vehículo con el valor calculado y el medio de pago"><br><sub><b>Salida y pago.</b> Efectivo, tarjeta o transferencia.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/10_cliente_reserva.jpg" alt="Reserva de un espacio desde el panel del cliente"><br><sub><b>Reserva.</b> El cliente aparta un espacio por 30 minutos.</sub></td>
    <td><img src="docs/capturas/56_qr_cliente.jpg" alt="Ingreso del cliente con el código QR de la portería"><br><sub><b>Entrada con QR.</b> El cliente escanea y elige su vehículo.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/46_reporte_ocupacion.jpg" alt="Reporte de ocupación por franja horaria"><br><sub><b>Reportes.</b> Ocupación, rotación e ingresos, con CSV.</sub></td>
    <td><img src="docs/capturas/44_pronostico.jpg" alt="Pronóstico de ocupación de las próximas 24 horas"><br><sub><b>Pronóstico.</b> Las próximas 24 horas, con su rango de confianza.</sub></td>
  </tr>
</table>

Todas las pantallas están en [docs/FRONTEND.md](docs/FRONTEND.md).

</details>

## Descarga

Descarga el APK desde la [página de versiones](https://github.com/bfailach/Parkway/releases/latest) en un teléfono con Android 8 o superior, ábrelo y permite instalar apps de esa fuente.

| Bienvenida | Cupos al levantar la esquina | Mi parqueo | Disponibilidad |
| --- | --- | --- | --- |
| ![Bienvenida en Android](docs/capturas/android_01_bienvenida.png) | ![Cupos libres debajo de la esquina de la bienvenida](docs/capturas/android_04_cupos_bienvenida.png) | ![Mi parqueo en Android](docs/capturas/android_02_mi_parqueo.png) | ![Disponibilidad en Android](docs/capturas/android_03_disponibilidad.png) |

La app de Android agrega notificaciones del sistema con la app en segundo plano, enlaces del QR que la abren directamente, inicio de sesión con la cuenta de Google del teléfono y el menú de compartir para los reportes en CSV.

> [!NOTE]
> En iPhone y en el computador, Parkway se instala desde el navegador con el botón **Instalar la app** de la portada. Abre sin conexión y se actualiza sola cuando vuelve.

## Primeros pasos

Con Parkway [en ejecución](#desarrollo) y los datos de ejemplo cargados:

1. **Mira los cupos.** Abre `http://localhost:5173` y desliza la portada: la maqueta 3D muestra el estado real de la sede.
2. **Reserva un espacio.** Entra como cliente y, en *Mi parqueo*, aparta un espacio para tu vehículo. Tienes 30 minutos para llegar.
3. **Registra el ingreso.** En otra ventana, entra como operador y digita esa placa en *Registrar ingreso*. El vehículo toma el espacio reservado.
4. **Míralo entrar.** En *Disponibilidad*, el plano 3D cambia en el momento, sin recargar la página.
5. **Cobra la salida.** Desde *En el parqueadero*, registra la salida, elige el medio de pago y entrega el comprobante.
6. **Revisa la operación.** Entra como administrador para ver *Pagos*, *Reportes* y *Bitácora*.

<details>
<summary><strong>Cuentas de ejemplo</strong></summary>

| Rol | Correo | Contraseña | Datos |
| --- | --- | --- | --- |
| Operador | operador1@parkway.test | Operador123* | |
| Administrador | admin@parkway.test | Admin123* | |
| Cliente | cliente1@parkway.test | Cliente123* | Carro ABC123 |
| Cliente | cliente2@parkway.test | Cliente123* | Moto XYZ78D |

Solo sirven en una instalación con `CUENTAS_PRUEBA=true`, como la local.

También se puede crear un cliente nuevo, con una cuenta de Google, desde *Crea una para reservar* en la pantalla de ingreso.

</details>

## Cómo funciona una visita

<p align="center">
  <img src="docs/imagenes/visita.svg" alt="Recorrido de una visita: llega y se valida la placa; entra y recibe un espacio; parquea mientras corre el valor; paga, se libera el espacio y sale el comprobante" width="100%">
</p>

El ingreso y la salida ocurren cada uno en una sola transacción: si un paso falla, nada queda a medias. No puede haber una salida sin pago ni un pago sin salida.

Cuando un espacio cambia, PostgreSQL avisa al backend y este a todas las pantallas abiertas por WebSocket, en unos 150 ms. El aviso solo dice qué sede cambió, sin placas ni datos personales. El detalle está en [docs/TIEMPO_REAL.md](docs/TIEMPO_REAL.md).

## Reglas de negocio

<details>
<summary><strong>Cobro</strong></summary>

- Horas completas por el valor de la hora, más cada fracción de 15 minutos iniciada. Las fracciones de una hora nunca superan el valor de la hora, ni un día el valor día.
- Ejemplo para automóvil: 1 h 20 min cuesta $4.000 + 2 × $1.500 = $7.000.
- El cobro nunca supera el tope por minuto del Decreto 026 de 2026, aunque la tarifa de la sede sea mayor.
- Un pago no se borra: el administrador lo anula con un motivo y puede cobrar de nuevo esa visita con otro comprobante.

> [!NOTE]
> Parkway no está conectado a una pasarela de pagos. En tarjeta y transferencia, el operador digita el número de aprobación o la referencia.

</details>

<details>
<summary><strong>Espacios y reservas</strong></summary>

- Una placa no puede tener dos ingresos abiertos, ni un espacio dos vehículos, aunque varios operadores registren al mismo tiempo.
- La reserva aparta el primer espacio libre del tipo de vehículo por 30 minutos, dentro del horario de la sede. Si el cliente no llega, se libera sola.
- Las placas siguen el formato de cada tipo: automóvil `ABC123` y motocicleta `ABC12D`. Las bicicletas reciben un código `BICI001`.

</details>

<details>
<summary><strong>Sedes y usuarios</strong></summary>

- Cada sede tiene sus pisos (de 1 a 6), tarifas, horario y operadores. Un operador solo registra en las sedes que tiene asignadas.
- Los usuarios no se borran: se inactivan o se bloquean, y el cambio surte efecto de inmediato. Siempre queda al menos un administrador activo.
- Tras 8 contraseñas equivocadas desde una misma dirección, esa cuenta espera 15 minutos. Cambiar una contraseña cierra las sesiones que estaban abiertas.
- La cuenta de cliente solo se crea con la autorización de datos personales de la Ley 1581 de 2012.

</details>

Todas las reglas, con los casos especiales, están en [docs/REGLAS.md](docs/REGLAS.md).

## Predicción de ocupación

Prophet estima la ocupación de cada sede para las próximas 24 horas y una red neuronal corrige la hora siguiente con lo que pasa en ese momento. El cliente la ve al reservar: si la sede va a estar casi llena, Parkway le sugiere otra.

Con 12 semanas de datos simulados, Prophet tiene un MAPE de 16,5 % en Sede Chapinero y de 22,9 % en Sede Zona T, frente a una meta de menos de 20 %. La red se equivoca en promedio 2,67 puntos porcentuales. El método y sus límites están en [docs/PREDICCION.md](docs/PREDICCION.md).

## Arquitectura

```mermaid
flowchart LR
    subgraph Clientes
        W["Web y PWA<br/>React + Three.js"]
        A["App de Android<br/>Capacitor"]
    end
    W & A -- "HTTP + WebSocket" --> API["API<br/>Express"]
    API -- "SQL" --> DB[("PostgreSQL")]
    DB -. "LISTEN/NOTIFY" .-> API
    IA["Pronóstico<br/>Prophet"] --> DB
```

- El backend tiene tres capas (presentación, negocio y datos) con un gestor de transacciones que también escribe la bitácora.
- La sesión usa JWT y las contraseñas se guardan con bcrypt. También se puede entrar con Google.
- El mismo backend corre en un solo nodo o como clúster, según las variables de entorno.

<details>
<summary><strong>Modo distribuido</strong></summary>

![Arquitectura distribuida: gateway Nginx, dos réplicas de la API, servicio de eventos, Redis, RabbitMQ y PostgreSQL con réplica](docs/diagramas/arquitectura.png)

El clúster de Docker Compose tiene un gateway Nginx con balanceo y relevo, dos réplicas de la API, Redis, RabbitMQ con patrón outbox, un microservicio de eventos y PostgreSQL con réplica. Si un nodo, Redis o RabbitMQ caen, los ingresos y las salidas siguen. La instalación y las pruebas de fallos están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

</details>

## Desarrollo

Requisitos: Node.js 18 o superior y PostgreSQL 14 o superior. En Windows, sigue la [guía paso a paso](docs/INSTALACION_WINDOWS.md).

```sh
git clone https://github.com/bfailach/Parkway.git
cd Parkway
createdb -U postgres parkway
psql -U postgres -d parkway -f database/schema.sql
psql -U postgres -d parkway -f database/seed.sql
psql -U postgres -d parkway -f database/demo.sql   # opcional: datos de ejemplo
```

Backend, en una terminal:

```sh
cd backend
cp .env.example .env   # escribe la contraseña de PostgreSQL en DB_PASSWORD
npm install
npm run dev            # http://localhost:3000
```

Frontend, en otra:

```sh
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Para compilar la app de Android, sigue [docs/ANDROID.md](docs/ANDROID.md).

<details>
<summary><strong>Qué trae <code>demo.sql</code></strong></summary>

`demo.sql` simula 12 semanas de operación hasta ayer, con el patrón de cada sede: Chapinero es de oficinas (llegan temprano, se quedan el día y el fin de semana baja a la mitad) y Zona T es comercial (almuerzo, tarde y noche, con más movimiento el viernes y el fin de semana). Respeta los festivos, la capacidad de cada sede y que un vehículo no esté en dos lugares a la vez. Hoy ocupa cerca del 60 % de los espacios, registra salidas del día, crea dos reservas activas que vencen a los 18 minutos y llena la bitácora. Así los reportes, el historial y el pronóstico tienen datos con sentido. Tarda unos segundos y se puede ejecutar varias veces para reiniciar los datos de ejemplo.

</details>

<details>
<summary><strong>Variables de <code>backend/.env</code></strong></summary>

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto de la API. En el ejemplo, `3000`. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Conexión a PostgreSQL. |
| `DATABASE_URL`, `DB_SSL` | Conexión en la nube, en lugar de las cinco anteriores. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Clave con la que se firman las sesiones y su duración. Genera una propia con `openssl rand -hex 32`: en producción el servidor no arranca con la del ejemplo. |
| `PROXIES_CONFIABLES` | Cuántos proxies propios hay delante del servidor: `0` ninguno, `1` Render o el gateway. Sirve para conocer la dirección del cliente al limitar los intentos de inicio de sesión. |
| `RESERVA_MINUTOS` | Minutos que dura una reserva. En el ejemplo, `30`. |
| `CUENTAS_PRUEBA` | Con `true`, muestra los usuarios de ejemplo en el ingreso. Sin ella no se muestran y se desactivan al arrancar los que conserven la contraseña de ejemplo. No la definas en producción. |
| `QR_MINUTOS`, `PUBLIC_URL` | Vigencia del QR de entrada y dirección pública de su enlace. Opcionales. |
| `GOOGLE_CLIENT_ID` | Activa el inicio de sesión con Google y deja la creación de cuentas de cliente solo con Google. Sin ella, el botón no aparece y las cuentas se crean con contraseña. |
| `BREVO_API_KEY`, `CORREO_REMITENTE` | Activan la recuperación de contraseña por correo. Sin ellas, la opción no aparece. |
| `RECUPERACION_CONSOLA` | Con `true`, escribe los códigos en la consola. Solo para desarrollo. |
| `ANDROID_CERT_SHA256`, `ANDROID_PACKAGE` | Permiten que el QR abra la app de Android. Opcionales. |

Las variables del modo distribuido están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

</details>

### Pruebas

```sh
cd backend
npm test                   # 88 pruebas unitarias, sin base de datos
npm run test:integracion   # 94 pruebas contra la base parkway_test
npm run cobertura          # las 170, con la cobertura de los servicios
```

| Prueba | Resultado |
| --- | --- |
| Concurrencia | De 50 ingresos simultáneos sobre 10 espacios se aceptan 10 y se rechazan 40, sin duplicados. |
| Rendimiento | Con 100 usuarios, el p95 es de 11 ms en consultas y 37 ms en ingresos, sin errores en 26.600 solicitudes. |
| Cobertura | 95,5 % de las líneas y 83,5 % de las ramas en la capa de servicios. |

Las condiciones, los criterios y las limitaciones están en [docs/PRUEBAS.md](docs/PRUEBAS.md).

## Estructura del proyecto

```text
Parkway/
├── backend/             API REST y WebSocket (Express + TypeScript)
│   ├── src/             Rutas, servicios, datos, tiempo real y modo distribuido
│   ├── tests/           Pruebas unitarias y de integración
│   └── scripts/         Pruebas de concurrencia, carga y arquitectura distribuida
├── frontend/            Interfaz web y app de Android
│   ├── src/             Pantallas, componentes, escena 3D y cliente de la API
│   └── android/         Proyecto nativo de Android (Capacitor)
├── database/            Esquema, datos iniciales, datos de ejemplo y migraciones
├── ia/                  Pronóstico con Prophet y entrenamiento de la red neuronal
├── servicios/eventos/   Microservicio consumidor de eventos (RabbitMQ)
├── despliegue/          Gateway Nginx y scripts de PostgreSQL del clúster
├── scripts/             readme_arte.py: dibuja las imágenes del README con el estilo de la app
├── docker-compose.yml   Clúster distribuido
└── docs/                Documentación, diagramas, capturas e imágenes
```

## Tecnologías

| Capa | Herramientas |
| --- | --- |
| Interfaz | React 18, TypeScript, Vite, PWA |
| 3D | Three.js, React Three Fiber y postprocesado |
| Android | Capacitor 9 |
| API | Node.js, Express, WebSocket, JWT, bcrypt |
| Datos | PostgreSQL, Redis y RabbitMQ (modo distribuido) |
| Predicción | Prophet y una red neuronal 6-8-1 entrenada en Python |
| Calidad | Pruebas unitarias, de integración, carga y concurrencia; GitHub Actions |

## Documentación

| Documento | Contenido |
| --- | --- |
| [Pantallas](docs/FRONTEND.md) | Cada pantalla con sus capturas, la escena 3D y el diseño |
| [Reglas de negocio](docs/REGLAS.md) | Operación, cumplimiento normativo, avisos y reportes |
| [API](docs/API.md) | Rutas, permisos y errores |
| [Tiempo real](docs/TIEMPO_REAL.md) | Avisos de PostgreSQL y WebSocket |
| [Predicción](docs/PREDICCION.md) | Prophet y la red neuronal, con sus resultados |
| [Arquitectura distribuida](docs/ARQUITECTURA.md) | Mecanismos, clúster con Docker Compose y simulación de fallos |
| [App de Android](docs/ANDROID.md) | Compilación, firma y publicación |
| [Pruebas](docs/PRUEBAS.md) | Concurrencia, carga y cobertura |
| [Estructura](docs/ESTRUCTURA.md) | Cada carpeta y archivo importante |
| [Revisión de diseño](docs/DISENO.md) | Accesibilidad y uso en celular |
| [Instalación en Windows](docs/INSTALACION_WINDOWS.md) | Guía paso a paso |
| [Revisión técnica](docs/REVISION.md) | Hallazgos, correcciones, validación y pendientes de diciembre de 2026 |

## Hoja de ruta

- Conexión con una pasarela de pagos.
- Pronóstico por tipo de vehículo y con registros reales, cuando se junten ocho semanas de operación.
- Notificaciones push desde el servidor para la app de Android.
- App de iOS con el mismo proyecto de Capacitor.

Los cambios de cada versión están en el [registro de cambios](CHANGELOG.md).

## Contribuir

Los reportes de errores y las ideas son bienvenidos en los [issues](https://github.com/bfailach/Parkway/issues/new/choose). Antes de proponer código, lee [CONTRIBUTING.md](CONTRIBUTING.md): la licencia pide una autorización previa.

## Licencia

Copyright © 2026 Bryan Failach y colaboradores. Todos los derechos reservados.

El código es público para consulta, pero no es de código abierto: usarlo, copiarlo, modificarlo o distribuirlo requiere autorización por escrito. Las condiciones completas están en [LICENSE](LICENSE).

Las tipografías [Big Shoulders](https://github.com/xotypeco/big_shoulders) y [Barlow](https://github.com/jpt/barlow), bajo la SIL Open Font License, se distribuyen con la aplicación.

<p align="center"><sub>Desarrollado por <a href="https://github.com/bfailach">Bryan Failach</a> y colaboradores</sub></p>
