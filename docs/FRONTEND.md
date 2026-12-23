# Frontend de Parkway

Aplicación web en React 18 con TypeScript y Vite, que también se empaqueta
como app de Android con Capacitor (ver [ANDROID.md](ANDROID.md)). Tiene modo oscuro y claro,
con el azul de la señal de parqueadero como color de acción; el amarillo se
reserva para las placas. Una escena 3D hecha con Three.js dibuja la sede
como una maqueta flotante, con sus pisos, su rampa en espiral y cada plaza
con su estado real en la base de datos. Los vehículos entran y salen
animados cuando el operador registra cada movimiento.

## Contenido

- [Portada pública](#portada-pública)
- [Ingreso y creación de cuenta](#ingreso-y-creación-de-cuenta)
- [Pantallas del cliente](#pantallas-del-cliente)
- [Pantallas del operador](#pantallas-del-operador)
- [Pantallas del administrador](#pantallas-del-administrador)
- [Modo claro y accesibilidad](#modo-claro-y-accesibilidad)
- [En el celular](#en-el-celular)
- [Cómo está hecha la escena 3D](#cómo-está-hecha-la-escena-3d)
- [Organización del código](#organización-del-código)
- [Diseño y accesibilidad](#diseño-y-accesibilidad)
- [App de Android y app instalable (PWA)](#app-de-android-y-app-instalable-pwa)

## Portada pública

La primera pantalla muestra la maqueta de la sede girando despacio y un
contador con los cupos libres en ese momento.

![Portada](capturas/01_portada.jpg)

**Cómo funciona.** Al hacer scroll, la cámara sigue a un carro de prueba
(placa PKW 026) por el flujo real: llega a la sede, la placa abre la barrera,
el sistema le asigna el primer espacio libre que existe en la base de datos en
ese momento y, al final, aparece el tiquete con el cobro.

| La placa abre la barrera | El sistema asigna el espacio | Sales y pagas lo justo |
| --- | --- | --- |
| ![Barrera](capturas/02_historia_barrera.jpg) | ![Plaza](capturas/03_historia_plaza.jpg) | ![Cobro](capturas/04_historia_cobro.jpg) |

**Cupos libres ahora** muestra los cupos por tipo de vehículo en cada sede
sobre la vista aérea del parqueadero. **Calcula cuánto pagas** usa las
tarifas vigentes y la misma regla de cobro del backend. El cierre invita al
personal a entrar al panel y a los clientes a crear su cuenta.

| Cupos libres ahora | Calculadora de tarifa | Cierre |
| --- | --- | --- |
| ![Cupos](capturas/05_cupos_en_vivo.jpg) | ![Tarifas](capturas/06_tarifas.jpg) | ![Cierre](capturas/07_cierre.jpg) |

## Ingreso y creación de cuenta

El ingreso es el mismo para todos los roles; después de iniciar sesión cada
uno ve solo sus pestañas. También se puede entrar con Google. El cliente
nuevo crea su cuenta con nombre, documento, correo, teléfono y contraseña;
cada campo se valida antes de enviar y otra vez en el backend, y la cuenta
solo se crea con la autorización de datos personales (Ley 1581 de 2012).

| Ingreso | Crear cuenta, con validación |
| --- | --- |
| ![Login](capturas/08_login.jpg) | ![Crear cuenta](capturas/09_crear_cuenta.jpg) |

## Pantallas del cliente

Pestañas: Mi parqueo, Mis vehículos, Cupos por sede, Mi historial y
Notificaciones.

- **Mi parqueo.** Si tiene una reserva, muestra el espacio, la cuenta
  regresiva de 30 minutos y el plano 3D con su plaza parpadeando en azul. Si
  su vehículo está dentro, lo muestra de cerca en su espacio, con el tiempo y
  el valor acumulado unidos a la carrocería (se actualizan cada segundo). Se
  gira arrastrando o con las flechas del teclado, y **Ver en el edificio**
  cambia al plano 3D con su plaza resaltada. Con una reserva se ve en su
  espacio reservado, y sin nada activo se ve el vehículo elegido para reservar. Si no tiene nada activo, muestra
  el formulario para reservar con el horario de la sede. Si la sede está
  cerrada o cierra antes de que venza la reserva, el botón se desactiva y el
  backend también rechaza la reserva.
- **Mis vehículos.** Agrega placas con la validación por tipo. Marca y color
  se eligen de una lista con la opción "Otro" al final; las marcas cambian
  según sea carro o moto. Las bicicletas no tienen placa ni marca: al
  agregarlas, el sistema les da un código único (BICI001, BICI002...) que el
  cliente le dice al operador al llegar. Si un vehículo está dentro o
  reservado, la tarjeta dice en qué sede y espacio está (y en qué piso, si la
  sede tiene varios), a qué hora entró o hasta qué hora vale la reserva.
- **Cupos por sede.** El plano 3D de cada sede, sin placas de otros clientes.
- **Mi historial.** Visitas con su valor y reservas con su estado.
- **Notificaciones.** El cliente elige cada cuánto ver el tiempo y el valor
  acumulado de su vehículo, un tope de dinero para recibir un aviso, cuántos
  minutos antes avisar que vence la reserva y si quiere avisos de entrada y
  salida. Se guardan en su cuenta. Los avisos aparecen en la página y,
  si el cliente lo permite, también como notificaciones del navegador.

![Vista del vehículo](capturas/67_vista_vehiculo.jpg)

![Reservar al lado del vehículo](capturas/69_parqueo_reservar.jpg)

![Vista del vehículo en el celular, en modo oscuro y claro](capturas/68_vista_celular.jpg)

| Reserva activa | Mis vehículos | Cupos por sede |
| --- | --- | --- |
| ![Reserva](capturas/10_cliente_reserva.jpg) | ![Vehículos](capturas/11_cliente_vehiculos.jpg) | ![Cupos](capturas/12_cliente_cupos.jpg) |

| Bicicleta con su código | Dónde está cada vehículo | Notificaciones |
| --- | --- | --- |
| ![Bicicleta](capturas/29_cliente_bicicleta.jpg) | ![Ubicación](capturas/40_vehiculo_ubicacion.jpg) | ![Notificaciones](capturas/30_notificaciones.jpg) |

**Reclamos.** Desde Mi historial el cliente reporta un cobro que no le
parece correcto, o lo busca por el número del comprobante si la visita quedó
a otra placa. Recibe un aviso cuando el administrador lo corrige o responde.

**Privacidad.** En Notificaciones ve sus autorizaciones con la fecha y puede
revocar la opcional. A las cuentas creadas antes de la política se les pide
la autorización al entrar.

| Reportar un cobro | Privacidad | Autorización pendiente |
| --- | --- | --- |
| ![Reclamo](capturas/65_reclamo_cliente.jpg) | ![Privacidad](capturas/66_privacidad.jpg) | ![Autorización](capturas/59_autorizacion_datos.jpg) |

## Pantallas del operador

Pestañas: Disponibilidad, Registrar ingreso, En el parqueadero, Reservas e
Historial. El selector de sede muestra solo las sedes asignadas al operador.

**Registrar ingreso.** El campo de placa tiene la forma de una placa de
Bogotá y valida el formato según el tipo de vehículo. Al registrar, el
sistema asigna el espacio y "imprime" el tiquete.

| Validación de placa | Ingreso registrado |
| --- | --- |
| ![Validación](capturas/13_validacion_placa.jpg) | ![Ingreso](capturas/14_ingreso.jpg) |

**Entrada con QR.** El botón **Mostrar QR de entrada** muestra el código de
la sede, que se renueva solo cada 2 minutos. El cliente lo escanea con el
celular (o con **Escanear QR de entrada** en Mi parqueo), elige su vehículo y
entra. En la portería aparece el vehículo registrado para que el operador
confirme que es el que llegó; si no coincide, anula el ingreso con un motivo.

| QR de la portería | El cliente entra desde el celular | Verificación en la portería |
| --- | --- | --- |
| ![QR](capturas/55_qr_operador.jpg) | ![Cliente](capturas/56_qr_cliente.jpg) | ![Verificación](capturas/57_qr_verificacion.jpg) |

Si la placa ya existe, el formulario dice de quién es el vehículo y llena la
marca y el color guardados; el operador puede cambiarlos. Para bicicletas, el
operador busca el código que dio el cliente; la lista muestra el color, el
dueño y si ya está dentro. Si la bicicleta llega sin registro, se le genera un
código al registrar el ingreso.

| Datos guardados del vehículo | Búsqueda de bicicleta |
| --- | --- |
| ![Datos guardados](capturas/25_ingreso_datos_guardados.jpg) | ![Bicicleta](capturas/26_ingreso_bicicleta.jpg) |

**Reservas.** Lista a los clientes que vienen en camino, con su teléfono, el
espacio apartado y el tiempo que les queda. El botón "Registrar ingreso" abre
el formulario con la placa y el tipo ya escritos, y el formulario avisa que
esa placa tiene reserva. Al registrar, el vehículo entra a su espacio
reservado y el tiquete lo indica.

| Reservas de la sede | Aviso de reserva | Ingreso con reserva |
| --- | --- | --- |
| ![Reservas](capturas/15_operador_reservas.jpg) | ![Aviso](capturas/16_aviso_reserva.jpg) | ![Ingreso con reserva](capturas/17_ingreso_con_reserva.jpg) |

**Disponibilidad.** Cupos por tipo, movimiento del día y el plano 3D, que se
gira con el mouse. En una sede de varios pisos, el filtro "Todos, Piso 1,
Piso 2..." deja ver un solo piso: los demás quedan translúcidos y la cámara
baja a la altura del piso elegido. El mismo filtro aplica al plano 2D, que
agrupa las plazas por piso. Al pasar sobre una plaza muestra su código y la placa; un
clic abre el detalle de la plaza, desde donde se registra la salida. La vista "Plano" muestra
en cada plaza la placa o el código de bicicleta del vehículo; al hacer clic se
abre el detalle con el vehículo, el dueño, la hora de ingreso, el valor hasta
ahora y el botón para registrar la salida.

Debajo de los cupos está la ocupación esperada en una hora, de la red
neuronal, y la gráfica de las **próximas 24 horas**: la línea es la
ocupación esperada, la franja es el rango de confianza del 80 %, la línea
punteada es lo que estimó Prophet solo con el calendario y las horas
sombreadas son las de la sede cerrada. Al pasar el cursor o tocar una hora
muestra su valor. Arriba resume la hora con más cupo, la hora pico y las
horas en que estará casi llena. Para lectores de pantalla, los mismos datos
van en una tabla oculta.

![Pronóstico de 24 horas](capturas/44_pronostico.jpg)

| Disponibilidad | Salida desde el plano 3D | Salida registrada |
| --- | --- | --- |
| ![Disponibilidad](capturas/18_disponibilidad.jpg) | ![Salida 3D](capturas/19_salida_desde_3d.jpg) | ![Salida](capturas/20_salida.jpg) |

![Plano 2D con el detalle de una plaza](capturas/27_plano_detalle.jpg)

**Buscar un vehículo.** El buscador del plano encuentra un vehículo por placa
o por el nombre del cliente, muestra su piso, lo resalta y abre su ficha.

![Buscar un vehículo en el plano](capturas/64_buscar_vehiculo.jpg)

**Animación en tiempo real.** Cuando se registra un ingreso, el vehículo
aparece en el borde de la maqueta, espera a que se levante la talanquera,
sube por la rampa si su plaza está en otro piso y entra de frente a su
plaza. Cuando se registra la salida, sale de reversa, baja por la rampa y se
va por la talanquera de salida. Lo ve en el momento cualquier pantalla que
tenga abierto el plano, porque el backend avisa por WebSocket cada cambio
confirmado.

| Solo el piso 1 | Un ingreso al piso 2, en cuatro momentos |
| --- | --- |
| ![Filtro de piso](capturas/37_filtro_piso.jpg) | ![Animación de ingreso](capturas/38_animacion_ingreso.jpg) |

**En el parqueadero** lista los vehículos dentro con su tiempo y valor
acumulado, y permite registrar la salida. **Corregir** cambia la placa, el
tipo y el espacio de un vehículo mal registrado, y los ingresos con QR sin
verificar quedan marcados.

**Avisos.** La campana de la barra elige qué movimientos de otros ve el
personal: ingresos con QR, ingresos y salidas, reservas, ocupación alta y
cobros. Llegan en la esquina de la pantalla y, con permiso, como
notificaciones del sistema.

![Avisos del operador](capturas/62_avisos_operador.jpg)

**Salida y pago.** El diálogo de salida muestra el total, que se
actualiza mientras está abierto, y pide el medio de pago: en efectivo,
botones con los billetes más probables y el cambio calculado; con tarjeta o
transferencia, el número de aprobación o la referencia. Un solo botón,
"Cobrar y dar salida", hace todo. El tiquete de salida es el comprobante: su
número, el medio de pago, lo recibido y el cambio. El historial y "Mi
historial" del cliente muestran el comprobante de cada visita.

| Salida y pago | Comprobante |
| --- | --- |
| ![Salida y pago](capturas/49_salida_pago.jpg) | ![Comprobante](capturas/50_comprobante.jpg) |
 **Historial** muestra las salidas
con filtros por placa o código, tipo de vehículo, marca, color, fechas, horas
de permanencia y valor pagado, y se puede ordenar por fecha, valor o tiempo.
La vista "Por vehículo" suma las visitas, el tiempo y el dinero de cada
vehículo.

La vista **Entradas y salidas** muestra cada movimiento en orden de hora.

| En el parqueadero | Historial | Entradas y salidas |
| --- | --- | --- |
| ![Activos](capturas/21_en_el_parqueadero.jpg) | ![Historial con filtros](capturas/28_historial_filtros.jpg) | ![Movimientos](capturas/63_historial_movimientos.jpg) |

## Pantallas del administrador

Tiene las mismas pestañas del operador, en todas las sedes, más **Sedes**,
**Pagos**, **Usuarios**, **Reportes**, **Bitácora** y **Red neuronal**.

**Sedes.** El administrador crea o edita cada sede con:

- nombre, dirección, ciudad y coordenadas;
- cantidad de pisos (de 1 a 6) y espacios de cada tipo de vehículo en cada
  piso; en los pisos 2 en adelante los códigos llevan el número del piso
  (2A-01 es el automóvil 01 del piso 2);
- tarifa (hora, fracción de 15 minutos y día) por tipo de vehículo;
- límites realistas para una sede en Bogotá: por piso, hasta 150
  automóviles, 80 motocicletas y 60 bicicletas; en toda la sede, hasta 600,
  300 y 200, y 800 espacios en total. El formulario marca el campo que se
  pasa y no deja guardar; el backend aplica los mismos límites. Si hay pocos
  cupos de bicicleta, recomienda el 10 % de los de automóvil (mínimo 12 si
  hay menos de 120), lo que la Ley 1811 de 2016 exige a los edificios
  públicos;
- horario de atención por día de la semana, con atajos para 24 horas o lunes
  a sábado;
- los operadores que tienen acceso a la sede.

Mientras edita, la vista previa 3D se arma con los pisos y espacios del
formulario, con el mismo filtro de pisos.
En una sede existente, un clic sobre un espacio libre lo marca fuera de
servicio o lo habilita de nuevo.

| Lista de sedes | Editar una sede | Horario y operadores |
| --- | --- | --- |
| ![Sedes](capturas/31_sedes.jpg) | ![Editar](capturas/32_editar_sede.jpg) | ![Horario](capturas/33_horario_operadores.jpg) |

| Nueva sede de tres pisos | Límites de espacios |
| --- | --- |
| ![Nueva sede de tres pisos](capturas/39_editor_pisos.jpg) | ![Límites](capturas/41_limites_sede.jpg) |

**Usuarios.** Lista de todas las cuentas con su documento, rol,
turno, sedes y estado, con búsqueda por nombre, correo o documento y
filtros por rol y estado. Desde aquí el administrador:

- crea clientes, operadores y administradores con su contraseña inicial;
- asigna el turno (día o noche) al personal y las sedes donde trabaja cada
  operador, las mismas que se ven en el editor de la sede;
- edita los datos, cambia el rol o pone una contraseña nueva;
- inactiva o bloquea una cuenta. No se borra nada: la persona deja de
  entrar, su sesión abierta se cierra en la siguiente petición y su
  historial se conserva. Si es un cliente con una reserva activa, la reserva
  se cancela y el espacio queda libre.

El administrador no puede cambiar su propio rol ni desactivarse, y el
sistema no deja inactivar al último administrador activo. Cada cambio queda
en la bitácora.

| Lista de usuarios | Editar un operador |
| --- | --- |
| ![Usuarios](capturas/42_usuarios.jpg) | ![Editar usuario](capturas/43_editar_usuario.jpg) |

**Pagos.** El cierre de caja por medio de pago y el total
recaudado, sin contar los anulados, y la lista de pagos con su comprobante,
filtrable por sede, medio, estado, fechas y placa o número. "Anular" pide el
motivo; el pago queda tachado con el motivo y quién lo anuló. Un pago
anulado ofrece "Cobrar de nuevo" para registrar el pago correcto.

**Reclamos y corrección de cobros.** Los reclamos pendientes aparecen arriba
de la lista. **Corregir cobro** recalcula la visita con la tarifa y el tope del
tipo correcto (solo si el valor no sube), anula el pago, emite uno nuevo y deja
la devolución en la bitácora; **Responder** contesta sin corregir.

| Pagos y cierre de caja | Anular un pago |
| --- | --- |
| ![Pagos](capturas/51_pagos.jpg) | ![Anular](capturas/52_anular.jpg) |

| Reclamos pendientes | Corregir un cobro |
| --- | --- |
| ![Reclamos](capturas/61_reclamos_admin.jpg) | ![Corregir cobro](capturas/60_corregir_cobro.jpg) |

**Reportes.** Filtros de sede, tipo de vehículo y periodo, con atajos
de fecha, y tres pestañas: ocupación por franja horaria (gráfica de barras
de lunes a viernes contra fines de semana y festivos, con la hora pico
resaltada en la tabla), rotación por espacio (con un medidor del tiempo
ocupado) e ingresos por periodo y sede (agrupados por día, semana o mes).
Cada pestaña empieza con cuatro indicadores y tiene el botón **Descargar
CSV**.

| Ocupación por franja | Rotación por espacio | Ingresos por periodo |
| --- | --- | --- |
| ![Ocupación](capturas/46_reporte_ocupacion.jpg) | ![Rotación](capturas/47_reporte_rotacion.jpg) | ![Ingresos](capturas/48_reporte_ingresos.jpg) |

**Bitácora:** todas las operaciones del sistema con su usuario,
entidad, resultado y detalle. Se filtran por usuario, operación, entidad
(registro, reserva, vehículo, sede, espacio o usuario), resultado y fechas.
Las operaciones revertidas muestran el motivo del error.

Un clic en el usuario de una fila muestra solo sus operaciones. Un clic en la
entidad, por ejemplo "Registro 55", muestra su historia completa sin importar
la fecha: quién registró el ingreso, quién la salida y cuánto se cobró. Los
filtros activos aparecen como etiquetas que se quitan con la ×.

| Bitácora del día | Historia de un registro |
| --- | --- |
| ![Bitácora](capturas/23_bitacora.jpg) | ![Historia de un registro](capturas/45_bitacora_historia.jpg) |

## Modo claro y accesibilidad

El botón de la luna cambia entre modo oscuro y claro; la escena 3D cambia
con él. El botón de accesibilidad abre un panel con tamaño del texto, alto
contraste, movimiento reducido, letra de lectura fácil, símbolos de estado en
el plano (para no depender solo del color) y plano 2D en lugar del 3D. Las
opciones se guardan en el navegador.

| Modo claro | Cliente en modo claro | Accesibilidad |
| --- | --- | --- |
| ![Modo claro](capturas/35_modo_claro.jpg) | ![Cliente claro](capturas/36_cliente_claro.jpg) | ![Accesibilidad](capturas/34_accesibilidad.jpg) |

## En el celular

La interfaz se adapta desde 360 px de ancho. En el teléfono, la cámara de la
portada se aleja para mostrar la maqueta completa y los textos pasan a una
sola columna.

![Celular](capturas/24_celular.jpg)

## Cómo está hecha la escena 3D

La escena no usa modelos descargados ni imágenes: todo se dibuja con código a
partir de los datos de la base. El estilo es el de una maqueta flotante
sobre un fondo liso, sin árboles, edificios ni paisaje: una base con bordes
redondeados, losas de concreto, asfalto gris, líneas amarillas, columnas con
franjas de peligro, barandas de concreto, una rampa en espiral y un núcleo
blanco de escaleras. La luz es de estudio, con sombras suaves y oclusión
ambiental para que las piezas se vean como objetos de una maqueta.

**La sede.** `three/layout.ts` convierte la lista de espacios en posiciones.
Cada piso se arma con carriles paralelos y una fila de plazas a cada lado,
con medidas por tipo de vehículo (carro 2,7 × 5,2 m). Al oeste corre la vía
de circulación, que une los carriles con la entrada al sur. Todos los pisos
comparten la huella del piso más largo; si la sede tiene más de un piso, la
rampa en espiral se ubica al suroeste y cada vuelta sube un piso. Si se
agregan espacios o pisos en la base, la maqueta crece sola.

**Los recorridos.** `three/rutas.ts` calcula el camino de cada vehículo como
una curva suave: desde el borde de la maqueta, por la talanquera, la vía de
circulación, la espiral (si hace falta) y el carril, hasta la plaza. La
salida empieza con un tramo en reversa. Los vehículos aceleran, frenan ante
la talanquera, se inclinan en la rampa y avisan su posición para que la
talanquera se levante cuando se acercan.

**Vehículos.** Hay cuatro carrocerías sin marca (sedán, compacto, camioneta y
pickup), una moto y una bicicleta. `three/formas.ts` describe cada carro con
unas pocas curvas (techo, cintura y ancho) y de ahí calcula la malla y la
máscara de vidrios, puertas y luces. `three/flota.ts` asigna a cada marca la
carrocería más común de sus carros; sin marca se usa el sedán. El color es el
que tiene guardado el vehículo. Ninguno copia un modelo real.

**Vista del vehículo.** `three/escaparate.ts` dibuja un vehículo de cerca en
su espacio, con el piso brillante y el fondo teñido de su color; los blancos,
grises y negros usan un fondo neutro. La usa el cliente en Mi parqueo y el
personal al elegir una plaza ocupada en el plano 3D. Está hecha con Three.js
directo, sin React Three Fiber, para descargar menos.

**Librerías.** Three.js dibuja en el navegador con WebGL. React Three Fiber
permite escribir la maqueta como componentes de React. Postprocessing agrega
la oclusión ambiental (N8AO) y, en modo oscuro, el brillo de las luces.

**Datos.** La página pide el estado de cada espacio
(`/api/estacionamiento/plano`, o `/espacios` para el personal, que incluye
placas) cada vez que llega un aviso por WebSocket de su sede, y cada 5
segundos si la conexión en tiempo real está caída. Cada espacio trae su
piso.

| Archivo | Qué dibuja o calcula |
| --- | --- |
| `three/layout.ts` | Posición de cada plaza por piso, vía de circulación, rampa y base |
| `three/Estructura.tsx` | Base, acceso con talanqueras y caseta, losas, columnas, barandas, rampa en espiral y núcleo |
| `three/Plazas.tsx` | Líneas, testigo de estado (verde libre, rojo ocupado, azul reservado), conos fuera de servicio y vehículos |
| `three/rutas.ts` | Recorridos de entrada y salida y el movimiento de los vehículos |
| `three/Vehiculo.tsx` | Vehículos de la maqueta: los estacionados por instancias y los que se mueven; versión translúcida para los pisos atenuados |
| `three/formas.ts` | Carrocerías: curvas, malla y máscara de vidrios, puertas y luces |
| `three/flota.ts` | Cada vehículo en una sola malla, en dos niveles de detalle, y la carrocería de cada marca |
| `three/materialVehiculo.ts` | Material único: pintura, vidrio, caucho, metal y luces |
| `three/escaparate.ts` | Vista de cerca del vehículo |
| `three/entorno.ts` | Luces de estudio para los reflejos |
| `three/Efectos.tsx` | Oclusión ambiental y brillo, en un archivo aparte |
| `three/colores.ts` | Colores por nombre |
| `three/materiales.ts` | Materiales compartidos y su versión translúcida para el filtro de pisos |
| `three/tema.ts` | Paletas clara y oscura de la maqueta |
| `three/texturas.ts` | Placas y sombra difusa dibujadas en un canvas |
| `three/Escena.tsx` | Cámara, luces, fondo y efectos |
| `three/control.ts` | Estado compartido con la página, sin Three.js |

**Cámara.** Tiene cuatro modos: portada (vuelo lento con paralaje del mouse),
historia (sigue el scroll; si la plaza está bajo otro piso, la cámara baja y
sigue al carro entre losas), vivo (vista aérea) y panel (el usuario la gira y
selecciona plazas).

**Rendimiento.**

- **Descarga por piezas.** El 3D no bloquea la primera página. La vista del
  vehículo descarga unos 196 kB comprimidos; la maqueta, 246 kB en el celular
  y 345 kB en computador, que además carga los efectos.
- **Pocas llamadas de dibujo.** Las piezas repetidas se unen o se dibujan por
  instancias: la sede de ejemplo pasó de unas 1.000 llamadas por cuadro a
  menos de 100.
- **Dibujo bajo demanda.** El plano y la vista del vehículo solo dibujan
  cuando algo cambia, y ninguna escena dibuja fuera de la pantalla.
- **Sombras fijas.** Se calculan al cambiar la maqueta, no en cada cuadro.
- **Calidad según el equipo.** Si el dibujo no va fluido, baja la resolución y
  luego se quitan los efectos.

Si el equipo no soporta WebGL se muestra el plano 2D y la tarjeta del vehículo
sin escena. Si el sistema tiene activada la opción de reducir movimiento, la
cámara no se mueve sola.

**Compatibilidad.** La escena usa three.js, que necesita WebGL2. Al
arrancar, `three/control.ts` revisa qué ofrece el navegador:

- **Sin WebGL2** (navegadores o teléfonos muy antiguos): no se monta la
  escena y la página muestra un fondo degradado en su lugar.
- **WebGL2 sin texturas de punto flotante** (Firefox en muchos teléfonos
  Android): la maqueta se dibuja y se anima sin el sombreado suave ni el
  brillo, que son los efectos que las necesitan.
- **Si la escena falla al dibujarse** por cualquier otro motivo, un límite de
  errores (`RespaldoEscena`) la cambia por el fondo, sin tumbar el resto de
  la página.
## Organización del código

```
frontend/src/
├── App.tsx                 # Rutas, sesión y pestañas por rol
├── pages/
│   ├── Portada.tsx         # Portada pública
│   ├── Login.tsx           # Ingreso y creación de cuenta
│   ├── Disponibilidad.tsx  # Cupos y plano 3D/2D
│   ├── Ingreso.tsx         # Registrar ingreso
│   ├── Activos.tsx         # Vehículos dentro y salida
│   ├── Reservas.tsx        # Reservas de la sede (personal)
│   ├── Historial.tsx       # Salidas registradas
│   ├── Bitacora.tsx        # Bitácora (administrador)
│   ├── admin/              # Sedes, Pagos, Usuarios, Reportes y Red neuronal
│   └── cliente/            # Mi parqueo, Mis vehículos, Mi historial, Notificaciones
├── components/             # PronosticoDia, Placa, Tiquete, Selector, CampoOpciones, FiltroPisos, Apariencia, Notificador, diálogos
├── three/                  # Escena 3D
├── lib/
│   ├── api.ts              # Cliente HTTP y tipos de la API
│   ├── plataforma.ts       # Web o app de Android, y dirección de la API
│   ├── nativo.ts           # Funciones de Android: barra de estado, atrás, notificaciones, compartir
│   ├── useConsulta.ts      # Consultas que se recargan con cada aviso en tiempo real
│   ├── tiempoReal.ts       # Conexión WebSocket única con reconexión
│   ├── tarifa.ts           # Regla de cobro (igual a la del backend)
│   ├── formato.ts          # Pesos, horas, duraciones y formatos de placa
│   ├── apariencia.ts       # Tema y opciones de accesibilidad
│   └── ruta.ts             # Rutas por hash (#/, #/ingresar, #/panel)
└── styles.css              # Estilos y variables de color
```

## Diseño y accesibilidad

**Todo a la vista.** En pantallas de al menos 1000 × 600 px, cada sección del
panel cabe en la ventana (`ajuste.css`). Las listas largas se desplazan dentro
de su recuadro con el encabezado fijo, y el título, los filtros y los botones
quedan visibles. Si el contenido no cabe, por ejemplo con la letra muy grande,
la sección se desplaza completa. `lib/usePantalla.ts` usa la misma medida para
decidir si el formulario de reserva va al lado del vehículo o en una ventana.

- **Temas:** oscuro (por defecto) y claro, con un botón en el encabezado.
- **Colores:** fondo negro, azul `#2f7bea` para botones, enlaces y foco, y
  amarillo `#f5c518` solo para placas. En los planos, verde es libre, rojo
  ocupado y azul reservado.
- **Tipografía:** Big Shoulders Display para títulos, inspirada en los rótulos
  de parqueadero, y Barlow para el texto. Las dos se incluyen en el proyecto,
  así que la interfaz funciona sin internet.
- **Listas de selección propias** que siempre se abren hacia abajo y se
  manejan con teclado (flechas, Enter, Escape y letra inicial).
- **Accesibilidad:** foco visible, etiquetas en todos los campos, mensajes de
  error junto al campo, roles ARIA en listas y diálogos, y respeto por la
  opción de reducir movimiento.
- **Validación:** cada formulario valida antes de enviar y muestra los errores
  que devuelve el backend en el campo correspondiente.


## App de Android y app instalable (PWA)

**Android.** `capacitor.config.ts` y la carpeta `android/` empaquetan la misma
interfaz como app nativa. `src/lib/plataforma.ts` dice si la página corre en
la app (`esAppNativa`) y arma las URL de la API y del WebSocket con
`VITE_API_URL`. `src/lib/nativo.ts` agrupa lo que cambia en el teléfono: la
barra de estado sigue al tema, el botón atrás cierra ventanas y vuelve, los
avisos salen como notificaciones de Android, los CSV se comparten con el menú
del sistema y los enlaces del QR abren la app. El inicio de sesión con Google
usa el selector de cuentas de Android. Los detalles están en
[ANDROID.md](ANDROID.md).

| Portada | Mi parqueo | Disponibilidad |
| --- | --- | --- |
| ![Portada en Android](capturas/android_01_portada.png) | ![Mi parqueo en Android](capturas/android_02_mi_parqueo.png) | ![Disponibilidad en Android](capturas/android_03_disponibilidad.png) |

**PWA.** `public/manifest.webmanifest` define el nombre, los íconos (`public/iconos/`,
con versiones adaptables para Android) y los colores. `public/sw.js` guarda la
página y los archivos de `assets/` para que la app abra sin conexión, y nunca
guarda la API. `src/lib/pwa.ts` registra el service worker (solo en
producción y fuera de la app nativa) y escucha el evento de instalación del
navegador. `src/components/Instalar.tsx` tiene el botón **Instalar la app**
(en iPhone, las instrucciones de Safari) y la franja de **sin conexión**. En
la app instalada, la barra del sistema toma el color del tema y el contenido
respeta la muesca y la barra de gestos del celular.

Sin conexión, una franja lo avisa y todo se actualiza solo cuando vuelve.

| Instalar desde la portada | Sin conexión |
| --- | --- |
| ![Instalar la app](capturas/53_pwa_instalar.jpg) | ![Sin conexión](capturas/54_pwa_sin_conexion.jpg) |
