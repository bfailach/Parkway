# Reglas de negocio

Cómo decide Parkway en cada operación: ingreso, cobro, reservas, sedes,
usuarios, avisos, reportes y cumplimiento normativo.

## Contenido

- [Operación](#operación)
- [Cumplimiento normativo](#cumplimiento-normativo)
- [Avisos en la plataforma](#avisos-en-la-plataforma)
- [Reportes](#reportes)

## Operación

**Ingreso.** El operador digita la placa y elige el tipo de vehículo.
El sistema valida el formato, crea el vehículo si no existe, toma el espacio
reservado o el primer espacio libre del tipo, abre el registro y marca el
espacio como ocupado. Todo ocurre en una sola transacción: si un paso falla,
nada queda a medias.

**Salida y pago.** El sistema calcula los minutos con la hora
de la base de datos y aplica la tarifa vigente. El operador elige el medio
de pago y confirma. En una sola transacción se cierra el registro, se libera
el espacio, se registra el pago como APROBADO y se emite el comprobante con
número consecutivo (`PKW-2026-000123`). Si algo falla, no queda una salida
sin pago ni un pago sin salida.

- **Efectivo:** el operador digita lo recibido (o lo deja vacío si es el
  valor exacto) y el sistema calcula el cambio. Si el valor subió mientras
  la pantalla estaba abierta y lo recibido no alcanza, la salida se rechaza
  y dice cuánto falta.
- **Tarjeta o transferencia:** el operador digita el número de aprobación
  del datáfono o la referencia de la transferencia. Por ahora no hay
  conexión con una pasarela de pagos.
- **Idempotencia:** la misma referencia no se puede registrar dos veces para
  el mismo medio de pago (restricción `uq_pago_referencia`), y un registro
  no puede tener dos pagos aprobados (índice único parcial
  `ux_pago_aprobado_por_registro`). Diez cobros simultáneos de la misma
  salida dejan un solo pago.

**Anulación.** El administrador anula un pago con un motivo de al
menos 10 caracteres. El pago no se borra: queda ANULADO con el motivo, quién
lo anuló y cuándo, y el comprobante se ve tachado. Después puede cobrar de
nuevo esa visita con otro pago y otro comprobante. Cada pago, anulación y
nuevo cobro queda en la bitácora. Los reportes, el cierre de caja y
los totales del día cuentan solo los pagos aprobados.

| Salida y pago | Comprobante | Pagos y cierre de caja | Anular un pago |
| --- | --- | --- | --- |
| ![Salida y pago](capturas/49_salida_pago.jpg) | ![Comprobante](capturas/50_comprobante.jpg) | ![Pagos](capturas/51_pagos.jpg) | ![Anular](capturas/52_anular.jpg) |

**Cobro.** Horas completas por el valor de la hora, más cada fracción de 15
minutos iniciada por el valor de la fracción. El cobro de un día nunca supera
el valor día, y las fracciones de una hora nunca superan el valor de la hora:
quedarse más tiempo nunca cuesta menos. Ejemplos para automóvil: 1 h 20 min
cuesta $4.000 + 2 × $1.500 = $7.000, y 40 minutos cuestan $4.000, no
3 × $1.500 = $4.500.

**Datos guardados del vehículo.** Cuando el operador digita una placa que ya
existe, el formulario de ingreso trae la marca y el color guardados y dice de
quién es el vehículo. El operador puede cambiarlos; al registrar, el vehículo
queda con los datos que confirmó.

**Bicicletas.** No tienen placa. Al agregar una bicicleta, el cliente recibe
un código único (BICI001, BICI002...) que le dice al operador al llegar. En el
ingreso, el operador busca el código; si la bicicleta llega sin registro, el
sistema genera uno nuevo.

**Límites de una sede.** Pensados para los parqueaderos de Bogotá: por piso,
hasta 150 automóviles, 80 motocicletas y 60 bicicletas; en toda la sede,
hasta 600, 300 y 200, y como máximo 800 espacios. El formulario recomienda
cupos de bicicleta equivalentes al 10 % de los de automóvil (mínimo 12 si hay
menos de 120), como pide la Ley 1811 de 2016 a los edificios públicos.

**Pisos.** Una sede puede tener de 1 a 6 pisos, unidos por una rampa en
espiral. El ingreso asigna primero los espacios del piso 1 y luego los de los
pisos de arriba. En los pisos 2 en adelante el código del espacio lleva el
número del piso: 2A-01 es el automóvil 01 del piso 2.

**Usuarios.** El administrador crea las cuentas de clientes,
operadores y administradores. El documento y el correo son únicos. El
personal lleva turno (día o noche) y cada operador, las sedes donde trabaja.
Los usuarios no se borran: se inactivan o se bloquean, y así conservan su
historial. Cada petición confirma en la base de datos que el usuario sigue
activo y toma su rol actual, de modo que inactivar una cuenta o cambiarle el
rol surte efecto de inmediato y no cuando vence el token. Al inactivar a un
cliente se cancela su reserva activa y se libera el espacio. El
administrador no puede cambiar su propio rol ni desactivarse, y siempre
queda al menos un administrador activo.

**Sedes y operadores.** Cada sede tiene sus propias tarifas y su horario por
día de la semana. Un operador solo puede registrar ingresos y salidas en las
sedes que el administrador le asignó. Al reducir los espacios de una sede se
quitan los libres de número más alto que nunca se usaron; los que tienen
historial se conservan.

**Horario.** El cliente no puede reservar si la sede está cerrada o si cierra
antes de que venza la reserva.

**Reservas.** El cliente reserva con uno de sus vehículos y el sistema
aparta el primer espacio libre de ese tipo, que queda RESERVADO y no se cuenta
como libre. Tiene 30 minutos para llegar (`RESERVA_MINUTOS` en `backend/.env`).
Al llegar, el operador digita la placa y el vehículo entra a ese espacio,
aunque no queden cupos libres. Si no llega, la reserva expira, el espacio se
libera y la expiración queda en la bitácora. Si el vehículo entra a otra sede,
la reserva se cancela.

**Integridad.**

- Una placa no puede tener dos ingresos abiertos.
- Un espacio no puede quedar asignado a dos vehículos, ni con varios
  operadores registrando ingresos al mismo tiempo (`FOR UPDATE SKIP LOCKED` e
  índices únicos parciales).
- La placa debe coincidir con el formato del tipo: automóvil `ABC123` y
  motocicleta `ABC12D`. Las bicicletas usan el código `BICI001` que asigna el
  sistema y no llevan marca.
- Los datos se validan en el formulario y otra vez en el backend.
- Cada operación queda en la tabla `transaccion` con el usuario, el resultado
  y, si falló, el motivo.

## Cumplimiento normativo

| Función | Cómo funciona |
|---|---|
| Topes tarifarios (Decreto 026 de 2026) | **El cobro de cada visita nunca supera el tope por minuto × los minutos de permanencia**, aunque la tarifa cobre por fracciones o haya quedado por encima del tope (por ejemplo, 5 minutos en automóvil: $1.150, no la fracción de $1.500). El valor que ven el operador y el cliente mientras el vehículo está dentro aplica la misma regla. Además, ninguna tarifa activa puede superar el tope en su tramo (la hora hasta 60 veces el tope, la fracción hasta 15 y el día hasta 1.440): el formulario no deja escribir más, el backend responde 422 y la base de datos la rechaza con el trigger `tr_tarifa_tope`. Topes: automóvil $230 ($253 con Sello Oro), motocicleta $161 ($177) y bicicleta $10 ($0). El administrador marca el Sello Oro al editar la sede, ve los máximos junto a las tarifas y, en *Sedes*, un aviso con las tarifas que hoy superan el tope. |
| Autorización de datos (Ley 1581 de 2012) | La cuenta de cliente solo se crea con la casilla de autorización marcada, y la autorización se guarda en la misma transacción. Las comunicaciones son opcionales y se pueden revocar desde *Notificaciones*. A las cuentas creadas antes de la política se les pide la autorización al iniciar sesión. Cada decisión queda en `consentimiento_datos` con la versión de la política. |
| Entrada con QR | El operador muestra el QR de la sede (*Registrar ingreso*, botón *Mostrar QR de entrada*). El cliente lo escanea con la cámara del celular o, si ya está en Parkway, con el botón *Escanear QR de entrada* de *Mi parqueo*; elige su vehículo y entra. Usa la misma transacción del operador; el flujo por placa no cambia. Al confirmarse, el QR del operador se oculta y aparece el vehículo registrado (placa, tipo, marca, color, cliente y espacio) para que el operador **verifique que es el que llegó**: si coincide, queda verificado; si no, lo anula con un motivo, sin cobro, y el espacio se libera. Los ingresos con QR sin verificar se marcan en *En el parqueadero*. Por seguridad el QR vale 2 minutos (`QR_MINUTOS`) y la pantalla del operador lo renueva sola, así que una foto del código no sirve más tarde; al escanearlo a tiempo, el cliente tiene 5 minutos para confirmar. En el historial el ingreso aparece como *Autoservicio (QR)*. |
| Vehículo mal registrado | Los formatos de placa de carro, moto y bicicleta no se cruzan, así que un tipo equivocado siempre llega con una placa equivocada; la corrección pide las dos. **Transparencia:** el aviso de entrada y *Mi parqueo* le dicen al cliente con qué tipo y tarifa quedó registrado. **Vehículo dentro:** en *En el parqueadero*, botón *Corregir*: cambia placa, tipo, espacio (el primero libre del tipo correcto) y tarifa en una transacción (`CORREGIR_INGRESO`); la salida se cobra con la tarifa correcta. **Visita ya pagada:** en *Pagos*, *Corregir cobro* (administrador) recalcula con la tarifa y el tope del tipo correcto; solo se permite si el valor no sube. Se anula el pago, se emite uno nuevo con el mismo medio y la devolución queda en la bitácora (`CORREGIR_COBRO`). **Reclamos:** el cliente reporta un cobro desde *Mi historial* o, si la visita quedó a otra placa, con el número del comprobante; el administrador lo resuelve con *Corregir cobro* o lo responde. El cliente recibe aviso de cada paso. |
| Inicio de sesión con Google | Botón *Continuar con Google* en el ingreso y en *Crear cuenta* (Google Identity Services). El servidor verifica el token de Google con sus llaves públicas: firma RS256, emisor, audiencia (`GOOGLE_CLIENT_ID`), vencimiento y correo verificado; no guarda contraseñas de Google. Una cuenta existente entra con su rol y queda vinculada (`usuario.google_sub`); una nueva se crea como cliente solo después de la autorización de datos de la Ley 1581. Luego la sesión es la de Parkway (JWT ES256). Sin `GOOGLE_CLIENT_ID` el botón no aparece. El Client ID se crea en Google Cloud (*Google Auth Platform → Clientes → Aplicación web*) con los orígenes autorizados del sitio. |
| Verificación del correo | Al crear una cuenta con contraseña, Parkway envía un código de 6 dígitos al correo y la cuenta solo se crea al confirmarlo. El código vence en 10 minutos, sirve una vez y admite 5 intentos; se puede pedir uno por minuto, 5 por hora y 10 por día por correo, y 20 por hora desde una misma dirección. Mientras tanto los datos quedan en `registro_pendiente`, con la contraseña cifrada, y se borran al usar el código o poco después de vencer. **Cuentas sin verificar** (las anteriores y las creadas sin envío de correos): siguen entrando igual, pero cuando el dueño del correo entra con Google se retira la contraseña y se cierran las sesiones abiertas, porque la cuenta la pudo crear otra persona. Recuperar la contraseña también verifica el correo. Las cuentas que crea un administrador se dan por verificadas. Sin `BREVO_API_KEY` y `CORREO_REMITENTE` la cuenta se crea sin código. |
| Recuperación de contraseña | *¿Olvidaste tu contraseña?* en el ingreso envía un código de 6 dígitos al correo de la cuenta (API de Brevo). El código vence en 10 minutos, sirve una vez y admite 5 intentos; se puede pedir uno por minuto, 5 por hora y 10 por día por correo. La respuesta es la misma exista o no la cuenta. Al cambiar la contraseña se cierran las demás sesiones (`usuario.sesiones_desde`) y queda en la bitácora (`RECUPERAR_CONTRASENA`). A las cuentas de ejemplo (`.test`) y a las inactivas no se les envía nada. La base guarda huellas, no el código ni el correo. Sin `BREVO_API_KEY` y `CORREO_REMITENTE` la opción no aparece. |

En una base existente, estas funciones necesitan las migraciones `database/migracion_distribuida.sql`, `database/migracion_normativa.sql`, `database/migracion_recuperacion.sql`, `database/migracion_integridad.sql` y `database/migracion_verificacion.sql`. **El servidor las aplica solo al arrancar**: cada archivo se corre una vez por versión (su huella queda en la tabla `migracion_aplicada`) y un candado de PostgreSQL evita que dos réplicas lo hagan a la vez. Se desactiva con `MIGRAR_AL_INICIAR=false`; a mano: `psql $DB -f database/migracion_normativa.sql`.

## Avisos en la plataforma

Cada operación importante que se confirma (ingreso, salida, reserva, cancelación,
reserva vencida, pago anulado, cobro nuevo y cambio de estado de un espacio)
publica un aviso por `pg_notify`. Llega a todas las réplicas y cada una lo
reenvía por WebSocket sin datos personales; la pantalla pide el detalle a la
API con su sesión.

| Quién | Qué recibe |
|---|---|
| Operador y administrador | Ingresos con QR, ingresos y salidas de otros, reservas nuevas, canceladas y vencidas, ocupación alta (90 %) y sede llena por tipo de vehículo, pagos anulados, cobros nuevos y espacios fuera de servicio. Las acciones propias no se avisan. Se eligen con la campana de la barra. Los importantes se quedan en pantalla hasta cerrarlos. |
| Cliente | Entrada y salida de su vehículo, tiempo y valor acumulado, aviso al pasar un monto y antes de que venza la reserva, reserva vencida, pago anulado, cobro nuevo y respuesta a sus reclamos. En la app de Android llegan como notificaciones del sistema. |

## Reportes

El administrador elige la sede (o todas), el tipo de vehículo y el periodo,
de un día a un año, con atajos para hoy, 7 días, 30 días, este mes y el mes
anterior. Hay tres reportes:

- **Ocupación por franja horaria:** la ocupación promedio y la máxima de cada
  hora del día, separando lunes a viernes de los fines de semana y festivos,
  y las llegadas por hora. Señala la hora pico.
- **Rotación por espacio:** cuántos vehículos usó cada espacio, cuántos por
  día, qué parte del tiempo estuvo ocupado y cuánto se cobró en él. Muestra
  el espacio más usado y los que no se usaron.
- **Ingresos por periodo y sede:** salidas, valor cobrado, valor promedio por
  salida y permanencia, agrupados por día, semana o mes. Incluye los
  periodos sin movimiento para que la serie no tenga huecos.

La ocupación de cada hora cuenta los vehículos dentro al inicio de la hora
sobre los espacios en servicio. Los ingresos son los pagos aprobados, por
medio de pago; un pago anulado deja de contar.

**Descargar CSV** guarda el reporte que se está viendo. El archivo usa UTF-8,
punto y coma y coma decimal para abrirse con doble clic en Excel en español.
Las celdas que empiezan por `=`, `+`, `-` o `@` llevan un apóstrofo para que
Excel no las tome como fórmulas.

| Ocupación por franja | Rotación por espacio | Ingresos por periodo |
| --- | --- | --- |
| ![Ocupación](capturas/46_reporte_ocupacion.jpg) | ![Rotación](capturas/47_reporte_rotacion.jpg) | ![Ingresos](capturas/48_reporte_ingresos.jpg) |
