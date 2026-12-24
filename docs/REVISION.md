# Revisión de ingeniería — diciembre de 2026

Qué se revisó, qué se encontró, qué se cambió y qué queda por decidir. Cada
hallazgo se comprobó en el código o con una prueba; los que solo son una
recomendación están al final.

## Hallazgos corregidos

| # | Gravedad | Hallazgo | Corrección | Prueba |
|---|---|---|---|---|
| 1 | Crítica | Con ES256 activo, el servidor aceptaba también tokens HS256. `docker-compose.yml` traía `JWT_SECRET` con un valor público, así que cualquiera podía firmarse una sesión de administrador en ese despliegue. Render no estaba expuesto: genera su propia clave. | `llaves.ts` solo acepta el algoritmo con el que firma. Se quitó el valor por defecto. | `llaves.test.ts`; token falso contra el clúster: 200 antes, 401 después |
| 2 | Alta | El QR de entrada y los códigos de recuperación usaban ese mismo secreto. | Con ES256 se derivan de la llave privada. | `llaves.test.ts` |
| 3 | Alta | Si faltaba el archivo de la llave, el servidor volvía a HS256 sin avisar. | Falla al arrancar. En producción tampoco arranca con una clave de ejemplo. | `llaves.test.ts` |
| 4 | Alta | La salida pedía una segunda conexión al pool dentro de su transacción. Con la caché de topes vencida, 14 salidas simultáneas agotaban las 10 conexiones y fallaban. | `topeMinuto` usa la conexión de la transacción. | `seguridad.test.ts` |
| 5 | Alta | Sin gateway (Render) no había límite de intentos de inicio de sesión. | `intentosService.ts`: 8 por cuenta y dirección, 50 por cuenta, en 15 minutos. Usa Redis si existe. | `seguridad.test.ts` |
| 6 | Media | Cambiar una contraseña desde Administración no cerraba las sesiones abiertas. | Actualiza `sesiones_desde`. | `seguridad.test.ts` |
| 7 | Media | Dos administradores que se inactivaban a la vez producían un interbloqueo y un error 500. | Las filas se bloquean siempre en el mismo orden; un interbloqueo responde 409. | `seguridad.test.ts` |
| 8 | Media | La base no impedía dos reservas activas de una placa o de un espacio; solo lo impedía el código. | Índices únicos parciales (`migracion_integridad.sql`). | `seguridad.test.ts` |
| 9 | Media | Los comprobantes son consecutivos: un cliente podía reclamar uno ajeno y ver la placa. | La placa ajena se muestra incompleta (`QW•••7`). | `seguridad.test.ts` |
| 10 | Media | El recaudo del servicio de eventos no descontaba anulaciones ni correcciones. | `cambioDeRecaudo` en `eventos/src/db.ts`. | Clúster: 152.490 → 152.720 con la salida → 152.490 al anular |
| 11 | Media | Un evento que la base rechaza por sus datos se reintentaba sin fin. | Va a la cola de mensajes muertos. | Revisión de código |
| 12 | Media | La imagen de Docker no llevaba `database/`: las migraciones se omitían en una base existente. | El `Dockerfile` copia los scripts. | Revisión de código |
| 13 | Baja | Una lectura lenta podía volver a guardar en caché un dato ya invalidado (hasta 5 s). | La llave de la caché lleva versión. | Escenario 5 del clúster |
| 14 | Baja | JSON mal formado, números fuera de rango y textos largos respondían 500. | 400 con un mensaje claro. | `seguridad.test.ts` |
| 15 | Baja | El tiempo de respuesta revelaba si un correo estaba registrado. | La contraseña se compara siempre. | Revisión de código |
| 16 | Baja | En pantallas de 1.280 px se cortaban los botones de Pagos y Usuarios. | Columna de acciones fija. | Capturas |

Sobre el código original, 8 de las 11 pruebas de `seguridad.test.ts` y 4 de las 6
de `llaves.test.ts` fallan. Con los cambios pasan todas.

## Lo que ya estaba bien

La asignación de espacios (`FOR UPDATE SKIP LOCKED` más índices únicos), el cobro
y el comprobante en la misma transacción, la referencia de pago como clave de
idempotencia, el patrón outbox, el control de sedes por operador, las consultas
parametrizadas y la protección contra fórmulas en los CSV. Los topes del Decreto
026 de 2026 coinciden con los publicados por la
[Alcaldía de Bogotá](https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=192044).

## Validación

| Comprobación | Resultado |
|---|---|
| Pruebas unitarias | 86 de 86 |
| Pruebas de integración (PostgreSQL 16) | 84 de 84 |
| Cobertura de `src/services` | 95,5 % líneas, 83,5 % ramas, 91,0 % funciones |
| Compilación de backend, frontend y servicio de eventos | Sin errores |
| `prueba:concurrencia` | 50 ingresos sobre 10 espacios: 10 aceptados. 20 cobros de una salida: 1 pago |
| `pruebaDistribuida.ts todo` | 11 de 11 escenarios, incluida la caída de un nodo, Redis, RabbitMQ y PostgreSQL |
| axe-core (WCAG 2.2 A y AA) | 15 pantallas sin infracciones: portada, ingreso, registro y las 10 del administrador |

El clúster se armó con los mismos procesos y la misma configuración de Nginx,
pero **sin Docker**, que no estaba disponible. La réplica de PostgreSQL, las
imágenes y `render.yaml` no se probaron.

## Por decidir

1. **Fracciones más caras que la hora: corregido.** Con la tarifa de ejemplo (hora
   $4.000, fracción $1.500), entre 31 y 45 minutos se cobraban $4.500 y entre 46
   y 59, $6.000, aunque la hora completa costaba $4.000. Pasaba en cada hora
   incompleta. Ahora las fracciones de una hora no superan el valor de la hora.
   Los cobros ya hechos no cambian.
2. **Vincular cuentas con Google: corregido.** Quien se registraba con un correo
   ajeno conservaba su contraseña cuando el dueño entraba después con Google.
   Ahora la cuenta se crea al confirmar un código enviado al correo, y en las
   cuentas sin verificar la contraseña se retira cuando el dueño entra con Google.
   El código necesita `BREVO_API_KEY` y `CORREO_REMITENTE` en el servidor.

## Limitaciones

- Sin Redis, cada nodo cuenta por su lado los intentos de inicio de sesión.
- `DB_SSL=true` cifra la conexión, pero no verifica el certificado del servidor.
- No hay política de seguridad de contenido (CSP): requiere ajustarla al botón de Google.
- No se probaron la app de Android, el correo (Brevo) ni el inicio con Google real.
- El pago con tarjeta o transferencia se digita a mano; no hay pasarela.

## Referencias a Claude y Anthropic

Había una: `.claude/` en `.gitignore`. Se quitó. Si usa esa herramienta en su
equipo, agregue la carpeta a su `.gitignore` global para no subirla por error.
No hay menciones en el código, la interfaz, la documentación ni las dependencias.

## Al desplegar

1. **Docker Compose:** ejecute `despliegue/generar-llaves.sh` si no lo ha hecho.
   Las sesiones ES256 siguen valiendo.
2. **Render:** agregue `PROXIES_CONFIABLES=1`.
3. `migracion_integridad.sql` se aplica sola al arrancar. Si hubiera reservas
   activas repetidas, conserva la más reciente y cancela las demás.
