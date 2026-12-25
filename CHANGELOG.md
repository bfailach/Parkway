# Registro de cambios

Aquí están los cambios importantes de Parkway. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones,
[Semantic Versioning](https://semver.org/lang/es/).

## [Sin publicar]

### Corregido

- En el navegador del celular, la barra inferior siempre queda a la vista. Antes podía quedar por debajo del borde de la pantalla.
- En el celular, el ingreso cabe completo en la pantalla, sin desplazarse.
- En el celular, la portada ya no tiene una franja negra arriba: la barra deja ver la maqueta y se vuelve sólida al desplazarse. El lema sube y queda debajo de ella.

## [1.7.2] - 2026-12-24

### Seguridad

- Las cuentas de ejemplo, que tienen la contraseña publicada, ya no aparecen en el ingreso y se desactivan al arrancar el servidor, salvo que se defina `CUENTAS_PRUEBA=true`. Si el administrador de ejemplo es el único, se conserva y el servidor lo avisa. Las instalaciones locales existentes deben agregar la variable a `backend/.env`.

## [1.7.1] - 2026-12-24

### Cambiado

- En la pantalla de inicio de la app de Android, el logo de Parkway se desdobla como la señal de la bienvenida. Si hay una sesión guardada, el mismo logo sigue en pantalla mientras se comprueba la cuenta.
- Debajo de la señal de la bienvenida ya no hay un espacio pintado: solo van los cupos o, si no se pueden consultar, un aviso.

## [1.7.0] - 2026-12-24

### Cambiado

- En la bienvenida de la app de Android, al levantar la esquina de la señal aparecen los cupos libres en ese momento, sumados entre las sedes abiertas. Antes decía «Tu espacio LIBRE», aunque no hubiera cupo.

## [1.6.0] - 2026-12-24

### Cambiado

- La bienvenida de la app de Android es una señal de parqueadero que se desdobla al abrir y cuya esquina se puede levantar. De fondo se desplaza despacio el plano de un parqueadero. Reemplaza la maqueta 3D, así que esa pantalla ya no carga el 3D.
- En la bienvenida, Crear cuenta es amarillo y el ingreso con Google muestra solo el logo.

## [1.5.0] - 2026-12-24

### Seguridad

- Si una cuenta tiene el correo sin verificar y su dueño entra con Google, la contraseña anterior deja de servir y se cierran las sesiones abiertas. Antes, quien la hubiera creado con un correo ajeno conservaba el acceso.

### Cambiado

- Los clientes nuevos crean su cuenta con Google, que ya comprobó el correo. Las cuentas existentes siguen entrando con su contraseña, y el administrador puede crear cuentas con contraseña.
- En las versiones anteriores de la app de Android, el formulario de crear cuenta con contraseña muestra un aviso para usar Google.

## [1.4.1] - 2026-12-24

### Seguridad

- Con la firma ES256 activa, el servidor ya no acepta tokens HS256. Antes, quien conociera `JWT_SECRET` (en `docker-compose.yml` tenía un valor por defecto público) podía firmarse una sesión de administrador.
- El servidor no arranca en producción con una clave de ejemplo, ni si falta el archivo de la llave.
- Límite de intentos fallidos al iniciar sesión, también sin gateway.
- Cambiar la contraseña de un usuario desde Administración cierra sus sesiones.
- Un reclamo hecho con el comprobante de otra persona ya no muestra la placa completa.
- Cabeceras de seguridad también en el despliegue de un solo nodo.

### Corregido

- Las fracciones de una hora ya no cuestan más que la hora. Con la tarifa de ejemplo, entre 31 y 59 minutos se cobraban $4.500 o $6.000 y la hora completa costaba $4.000. Los cobros ya hechos no cambian. La app de Android muestra ahora el mismo valor que cobra el servidor.
- Varias salidas simultáneas ya no agotan las conexiones con la base.
- Dos administradores que se editan entre sí ya no provocan un interbloqueo.
- El resumen de recaudo del servicio de eventos descuenta las anulaciones y las correcciones.
- Un evento con datos inválidos pasa a la cola de mensajes muertos en vez de reintentarse sin fin.
- La caché de cupos no puede volver a guardar un dato anterior al último cambio.
- La imagen de Docker incluye los scripts de migración, que antes se omitían al arrancar.
- Los botones de las tablas de Pagos y Usuarios quedan siempre a la vista.
- Un cuerpo JSON mal formado responde 400 en vez de 500.

### Agregado

- La base garantiza una sola reserva activa por placa y por espacio (`migracion_integridad.sql`).

## [1.4.0] - 2026-12-23

### Cambiado

- La bienvenida de la app de Android tiene de fondo la maqueta 3D del parqueadero, muy tenue y girando despacio.

### Corregido

- El botón Continuar con Google ya no aparece cuando ese ingreso no está disponible, por ejemplo sin conexión.

## [1.3.0] - 2026-12-23

### Corregido

- El ícono de la app instalada, en Android, iPhone y la web, llena todo el espacio. Ya no tiene borde negro.

### Eliminado

- El modo claro, en la web y en la app de Android. Parkway se ve siempre en modo oscuro, también para quien había elegido el claro.

## [1.2.0] - 2026-12-23

### Cambiado

- La app de Android abre en una pantalla de bienvenida con Crear cuenta, Ingresar y Google, en lugar de la portada de la web. Con la sesión iniciada va directo al panel.

### Corregido

- En la app de Android, el botón Continuar con Google vuelve a responder al tocarlo.
- En el celular, Mi parqueo ya no corta el espacio, el tiempo ni el valor cuando la letra está en el tamaño más grande.

## [1.1.0] - 2026-12-23

### Agregado

- Vista 3D del vehículo: el cliente ve su carro, moto o bicicleta en Mi parqueo (dentro con el tiempo y el valor, en su espacio reservado o fuera del parqueadero), y el personal lo ve al elegir una plaza ocupada en el plano 3D.
- Recuperación de contraseña con un código por correo. Al cambiarla se cierran las demás sesiones.
- Registro de cambios, guía para contribuir y plantillas de issues y pull requests.

### Cambiado

- Nueva identidad visual en toda la app: un solo juego de colores, tamaños de letra, espacios y esquinas. Las cifras y los espacios son lo más grande de cada pantalla, el amarillo es solo de las placas y cada estado tiene color y forma.
- En un computador, el menú pasa a la izquierda y todas las secciones se alinean a los mismos bordes.
- En el celular y en la app de Android, las secciones más usadas quedan en una barra inferior y el resto en Más. Las tablas se ven como tarjetas, los filtros se pliegan y las ventanas suben desde abajo.
- En la app de Android, el botón atrás vuelve a la primera sección del panel y desde ahí minimiza la app.
- En el celular, la barra inferior muestra solo íconos, cada uno acorde con su sección, y la letra es un poco más pequeña. Las secciones con plano 3D se preparan después de iniciar sesión y quedan listas al volver, así la barra ya no se traba al cambiar de sección.
- El cliente ve lo justo: Cupos muestra los libres por tipo de vehículo y el plano 3D; Mi historial reúne sede y espacio, y fecha, en cada visita; el aviso de datos personales es más corto.
- El lema de la portada vuelve a mayúsculas sostenidas.

### Corregido

- En el celular: los totales del historial ya no se enciman, las pestañas del historial y de los reportes caben completas, los correos largos no se parten, los campos de marca y color muestran su texto y el contenido de la portada ya no pasa por detrás del logo.
- Mi parqueo muestra el vehículo en grande con el espacio, el tiempo y el valor al lado, con el mismo diseño dentro, con reserva o fuera del parqueadero.
- En el parqueadero muestra los cupos libres y un botón para registrar un ingreso.
- En un computador, cada sección del panel cabe en la ventana sin desplazar la página: las listas largas se desplazan dentro de su recuadro. En el celular caben completas Mi parqueo y Registrar ingreso.
- Mi parqueo muestra el formulario de reserva al lado del vehículo; en el celular se abre en una ventana.
- El pronóstico de 24 horas es una pestaña del plano, y Mi historial separa visitas, reservas y reclamos.
- La maqueta 3D tiene pintura, vidrios y reflejos más reales, y vehículos nuevos sin marca.
- El 3D descarga menos, dibuja unas diez veces menos piezas por cuadro y no gasta batería cuando nada se mueve.
- El README tiene el estilo de la app: portada, demostración animada, funciones por rol y recorrido de una visita. `scripts/readme_arte.py` dibuja las imágenes.
- La API, las reglas de negocio, el tiempo real y la predicción tienen su propio documento en `docs/`.

## [1.0.2] - 2026-12-17

### Corregido

- Ingreso con Google en la app de Android.

## [1.0.1] - 2026-12-17

### Agregado

- Licencia del proyecto, con todos los derechos reservados.

### Corregido

- La app de Android ya no se superpone con la barra de estado del teléfono.

## [1.0.0] - 2026-12-13

Primera versión publicada, con la app de Android.

### Agregado

- **Cupos en tiempo real** por sede y tipo de vehículo, con plano 3D y 2D, filtro por piso y animación de ingresos y salidas.
- **Ingreso y salida** por placa o con QR, con asignación automática del espacio y cálculo del cobro.
- **Pagos** en efectivo, tarjeta o transferencia, con comprobante, anulación y cierre de caja.
- **Reservas** de 30 minutos dentro del horario de la sede.
- **Panel del cliente** con sus vehículos, visita en curso, historial, avisos y reclamos de cobro.
- **Administración** de sedes, tarifas, horarios, operadores y usuarios, con bitácora de transacciones.
- **Reportes** de ocupación, rotación e ingresos, con exportación a CSV.
- **Predicción de ocupación** con Prophet y una red neuronal.
- **Cumplimiento normativo**: topes tarifarios del Decreto 026 de 2026 y autorización de datos de la Ley 1581 de 2012.
- **App de Android** con Capacitor y aplicación web instalable (PWA).
- **Modo distribuido** con gateway, réplicas, Redis, RabbitMQ y PostgreSQL con réplica.
- Inicio de sesión con Google, modo claro y opciones de accesibilidad.

[Sin publicar]: https://github.com/bfailach/Parkway/compare/v1.7.2...HEAD
[1.7.2]: https://github.com/bfailach/Parkway/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/bfailach/Parkway/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/bfailach/Parkway/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/bfailach/Parkway/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/bfailach/Parkway/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/bfailach/Parkway/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/bfailach/Parkway/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/bfailach/Parkway/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/bfailach/Parkway/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/bfailach/Parkway/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/bfailach/Parkway/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/bfailach/Parkway/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/bfailach/Parkway/releases/tag/v1.0.0
