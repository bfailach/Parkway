# API

Rutas REST y WebSocket del backend. Las que piden sesión usan el token en el
encabezado `Authorization: Bearer <token>`.

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/health` | Público | Estado del servicio |
| WS | `/api/tiempo-real` | Público | Avisos `{"tipo":"espacios","sede":1}` cuando cambian los espacios de una sede y `{"tipo":"actividad","sede":1,"operacion":"INGRESO"}` cuando se confirma una operación importante (sin placas ni nombres) |
| POST | `/api/auth/login` | Público | Inicia sesión y devuelve el token |
| POST | `/api/auth/registro` | Público | Envía un código al correo para crear una cuenta de cliente. El cuerpo lleva `"verificacionCorreo":true`; sin él responde 409. Responde 202 con `{"solicitud","correo","minutos","esperaSegundos"}`. Sin envío de correos configurado crea la cuenta y responde 201 con la sesión |
| POST | `/api/auth/registro/confirmar` | Público | Crea la cuenta e inicia la sesión. Cuerpo: `{"solicitud":"...","codigo":"123456"}` |
| GET | `/api/auth/me` | Sesión | Usuario de la sesión |
| GET | `/api/catalogos/parqueaderos` | Público | Sedes |
| GET | `/api/catalogos/tipos-vehiculo?idParqueadero=1` | Público | Tipos de vehículo con la tarifa vigente de la sede |
| GET | `/api/catalogos/parqueaderos/:id/horario` | Público | Horario de la sede y si está abierta ahora |
| GET | `/api/catalogos/parqueaderos/:id/prediccion?idTipo=1` | Público | Ocupación esperada en una hora (red neuronal) y sede alternativa si pasa del 90 % |
| GET | `/api/catalogos/parqueaderos/:id/pronostico` | Público | Ocupación esperada en cada una de las próximas 24 horas con su rango de confianza, la mejor hora y la hora pico |
| GET | `/api/prediccion?idParqueadero=1` | Público | Lo mismo, con una ruta corta |
| GET | `/api/catalogos/red-neuronal` | Público | Pesos y métricas de la red, para el simulador |
| GET | `/api/estacionamiento/resumen?idParqueadero=1` | Público | Cupos por tipo de vehículo |
| GET | `/api/estacionamiento/disponibilidad?idParqueadero=1&idTipo=1` | Público | Espacios libres |
| GET | `/api/estacionamiento/plano?idParqueadero=1` | Público | Estado de cada espacio, sin placas |
| GET | `/api/estacionamiento/mis-sedes` | Personal | Sedes asignadas al operador (todas para el administrador) |
| GET | `/api/estacionamiento/vehiculos?q=BICI0&idTipo=3` | Personal | Buscar vehículos por placa o código |
| GET | `/api/estacionamiento/vehiculos/:placa` | Personal | Marca, color y dueño guardados de un vehículo |
| GET | `/api/estacionamiento/espacios?idParqueadero=1` | Personal | Plazas con la placa del vehículo o de la reserva |
| GET | `/api/estacionamiento/activos?idParqueadero=1&placa=ABC` | Personal | Vehículos dentro y valor acumulado |
| GET | `/api/estacionamiento/historial?idParqueadero=1&placa=…&idTipo=…&marca=…&color=…&desde=…&hasta=…&minutosMin=…&minutosMax=…&valorMin=…&valorMax=…&orden=…&agrupar=vehiculo` | Personal | Salidas registradas con filtros, totales por vehículo (`agrupar=vehiculo`) o entradas y salidas en orden de hora (`agrupar=movimientos`) |
| GET | `/api/estacionamiento/totales-dia?idParqueadero=1` | Personal | Ingresos, salidas y valor del día |
| GET | `/api/estacionamiento/reservas?idParqueadero=1` | Personal | Reservas activas y del día, con el cliente |
| POST | `/api/estacionamiento/ingreso` | Personal | Registra un ingreso |
| POST | `/api/estacionamiento/salida/:idRegistro` | Personal | Registra la salida con su pago y comprobante. Cuerpo: `{"metodo":"EFECTIVO","recibido":10000}` o `{"metodo":"TARJETA","referencia":"482913"}` |
| GET | `/api/estacionamiento/qr-ingreso?idParqueadero=1` | Personal | QR firmado de la sede para la entrada en autoservicio (enlace, imagen SVG y vencimiento) |
| GET | `/api/estacionamiento/actividad?idParqueadero=1&desde=…` | Personal | Movimientos recientes de la sede hechos por otros (ingresos, salidas, reservas, vencimientos, anulaciones, espacios), para los avisos |
| GET | `/api/cliente/estado` | Cliente | Reserva activa y vehículos dentro con valor acumulado |
| GET | `/api/cliente/historial` | Cliente | Visitas cerradas |
| GET, POST | `/api/cliente/vehiculos` | Cliente | Consultar (con la sede y el espacio donde está cada uno) y registrar vehículos propios |
| DELETE | `/api/cliente/vehiculos/:placa` | Cliente | Quitar un vehículo de la cuenta |
| GET, POST | `/api/cliente/reservas` | Cliente | Consultar y crear reservas |
| POST | `/api/cliente/reservas/:idReserva/cancelar` | Cliente | Cancelar una reserva activa |
| GET, PUT | `/api/cliente/preferencias` | Cliente | Configuración de las notificaciones |
| GET | `/api/cliente/actividad?desde=…` | Cliente | Reservas vencidas, pagos anulados, cobros nuevos, ingresos o cobros corregidos y respuestas a sus reclamos |
| GET | `/api/cliente/ingreso-qr/:token` | Cliente | Sede del QR escaneado y vehículos con los que puede entrar |
| POST | `/api/cliente/ingreso-qr` | Cliente | Registra su propio ingreso con el QR. Cuerpo: `{"token":"…","placa":"ABC123"}` |
| GET | `/api/auth/google/configuracion` | Público | Client ID de Google para el botón, o `null` si no está habilitado |
| POST | `/api/auth/google` | Público | Inicia sesión con Google. Cuerpo: `{"credencial":"<ID token>"}`; para una cuenta nueva, también `"aceptaTratamiento":true` |
| GET | `/api/auth/recuperacion/configuracion` | Público | Si la recuperación está activa: `{"habilitada":true}` |
| POST | `/api/auth/recuperacion` | Público | Pide un código. Cuerpo: `{"correo":"..."}`. Responde 202 exista o no la cuenta, y 429 si se superan los límites |
| POST | `/api/auth/recuperacion/restablecer` | Público | Cambia la contraseña e inicia la sesión. Cuerpo: `{"solicitud":"...","codigo":"123456","contrasena":"..."}` |
| GET, POST | `/api/cliente/reclamos` | Cliente | Sus reclamos; reportar un cobro. Cuerpo: `{"idRegistro":12,"motivo":"…"}` o `{"comprobante":"PKW-2026-000123","motivo":"…"}` |
| POST | `/api/estacionamiento/registros/:idRegistro/corregir` | Personal | Corrige placa y tipo de un vehículo que sigue dentro. Cuerpo: `{"placa":"ABC12D","idTipo":2,"motivo":"…"}` |
| GET | `/api/admin/registros/:id/simular-cobro?idTipo=2` | Administrador | Cuánto costaría la visita con otro tipo y cuánto se devolvería |
| POST | `/api/admin/registros/:id/corregir-cobro` | Administrador | Corrige un cobro pagado (nuevo pago y devolución). Cuerpo: `{"placa":"ABC12D","idTipo":2,"motivo":"…","idReclamo":3}` |
| GET | `/api/admin/reclamos?estado=PENDIENTE` | Administrador | Reclamos de los clientes |
| POST | `/api/admin/reclamos/:id/responder` | Administrador | Responder sin corregir. Cuerpo: `{"estado":"RECHAZADO","respuesta":"…"}` |
| GET | `/api/topes-tarifarios` | Público | Tarifa máxima por minuto del Decreto 026 de 2026 y máximos por hora, fracción y día |
| GET | `/api/topes-tarifarios/revision` | Administrador | Tarifas activas que superan el tope |
| GET | `/api/politica-datos` | Público | Aviso de privacidad y finalidades (Ley 1581 de 2012) |
| GET, POST | `/api/usuarios/me/consentimientos` | Sesión | Autorizaciones vigentes con su historial; otorgar o revocar la opcional |
| GET | `/api/salud/distribuida` | Público | Réplica que responde y estado de la base, la réplica, Redis, RabbitMQ y el outbox |
| GET | `/.well-known/jwks.json` | Público | Llave pública ES256 de firma de los tokens |
| GET | `/.well-known/assetlinks.json` | Público | Verificación de Android App Links para que el QR abra la app |
| GET | `/eventos/resumen?sede=1&dias=7` | Administrador | Servicio de eventos: resumen por sede y día |
| GET | `/eventos/recientes?limite=20` | Administrador | Servicio de eventos: últimos eventos recibidos |
| GET, POST | `/api/admin/parqueaderos` | Administrador | Consultar y crear sedes con pisos, espacios por piso, tarifas, horario y operadores |
| GET, PUT | `/api/admin/parqueaderos/:id` | Administrador | Consultar y editar una sede |
| PATCH | `/api/admin/espacios/:id` | Administrador | Marcar un espacio fuera de servicio o habilitarlo |
| GET | `/api/admin/operadores` | Administrador | Operadores disponibles para asignar |
| GET | `/api/admin/pagos?desde=…&hasta=…&idParqueadero=…&metodo=…&estado=…&q=…` | Administrador | Pagos con su comprobante y cierre de caja por medio de pago |
| POST | `/api/admin/pagos/:id/anular` | Administrador | Anula un pago con `{"motivo":"…"}` |
| POST | `/api/admin/registros/:id/pago` | Administrador | Cobra de nuevo una visita cuyo pago se anuló |
| GET, POST | `/api/admin/usuarios?q=…&rol=…&estado=…` | Administrador | Consultar usuarios con filtros y crear uno con rol, turno y sedes |
| GET, PUT | `/api/admin/usuarios/:id` | Administrador | Consultar y editar un usuario (la contraseña cambia solo si se envía) |
| PATCH | `/api/admin/usuarios/:id/estado` | Administrador | Activar, inactivar o bloquear un usuario |
| GET | `/api/admin/reportes/:tipo?desde=…&hasta=…&idParqueadero=…&idTipo=…&agrupacion=dia\|semana\|mes` | Administrador | Reportes `ocupacion`, `rotacion` o `ingresos`; con `&formato=csv` descarga el CSV |
| GET | `/api/admin/bitacora?idUsuario=…&tipo=…&entidad=…&idEntidad=…&estado=…&desde=…&hasta=…` | Administrador | Bitácora de transacciones con sus filtros, y los usuarios, operaciones y entidades que aparecen en ella |

Errores: 400 si un campo no es válido (con el detalle por campo), 401 sin
sesión, 403 sin permiso, 404 si la sede o el registro no existen y 409 si una
regla de negocio lo impide, por ejemplo cuando no hay espacios libres.

Ejemplo de ingreso:

```bash
curl -X POST http://localhost:3000/api/estacionamiento/ingreso \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"placa":"ABC123","idTipo":1,"idParqueadero":1}'
```
