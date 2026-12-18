# Tiempo real

Las pantallas cambian en el momento en que la portería confirma una
operación, sin recargar la página:

1. Un trigger en la tabla `espacio` (`tr_espacio_tiempo_real`) envía un aviso
   con `pg_notify` cada vez que cambia el estado de un espacio. PostgreSQL lo
   entrega solo cuando la transacción hace COMMIT: una operación revertida
   no avisa.
2. El backend escucha el canal con `LISTEN` y reenvía el aviso
   `{"tipo":"espacios","sede":1}` a las pantallas conectadas por WebSocket en
   `/api/tiempo-real`.
3. Cada pantalla abierta en esa sede vuelve a pedir sus datos a la API:
   cupos, plano 3D, vehículos dentro, reservas y el estado del cliente.

Cubre todo cambio de espacio, también la expiración automática de las
reservas, y funciona aunque el servicio corra en varios nodos, porque el
aviso sale de la base de datos. El aviso solo dice qué sede cambió; las
placas y los datos del cliente siguen saliendo de la API con su token.
Entre el COMMIT y el aviso pasan unos 150 ms.

Si la conexión se cae, el frontend reintenta con espera creciente y mientras
tanto vuelve a consultar cada 5 a 15 segundos, como antes. Con la conexión
abierta solo consulta una vez por minuto, por si se pierde un aviso. En
Disponibilidad se ve el estado: **En vivo** o **Reconectando**.

En una base creada antes de esta versión, agregue el trigger sin borrar
datos con `psql -U postgres -d parkway -f database/migracion_tiempo_real.sql`.
Si falta, el backend lo indica al arrancar y las pantallas siguen
consultando cada pocos segundos.
