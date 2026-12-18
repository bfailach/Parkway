# Predicción de ocupación

Dos modelos trabajan juntos: Prophet estima las próximas 24 horas y una red
neuronal corrige la hora siguiente con el estado actual de la sede.

## Pronóstico de las próximas 24 horas

Prophet estima la ocupación de cada sede para cada una de las próximas horas,
con un rango de confianza del 80 %. Usa la
estacionalidad diaria (una curva para entre semana y otra para fines de
semana y festivos), la semanal y los festivos de Colombia.

```bash
pip install -r ia/requirements.txt
python ia/pronostico_prophet.py      # todas las sedes; --sede 1 para una
```

El script arma la serie de ocupación por hora de las últimas 12 semanas con
los registros de entrada y salida. Si una sede todavía no tiene ocho semanas
de registros, el mínimo para un buen ajuste, usa una serie simulada con el
mismo patrón de la red neuronal y lo deja anotado. Evalúa el modelo con las
dos últimas semanas reservadas y guarda en `prediccion_ocupacion` las
próximas 48 horas (modelo `PROPHET`), así el cálculo de las 2:00 a. m. sirve
el día completo. Las métricas quedan en `modelo_pronostico`.

Resultado con la historia de 12 semanas de `demo.sql`: MAPE de 16,5 % en
Sede Chapinero, que cumple la meta de menos de 20 %, y de 22,9 % en Sede
Zona T, que no la cumple. El error medio es de 4 a 5 puntos porcentuales y
cerca del 80 % de los valores reales cae dentro del rango. El MAPE no cuenta
las horas con menos de 10 % de ocupación, porque dividir por casi cero lo
infla. Sin esa historia (una base solo con `seed.sql`), el script usa la
serie simulada y lo indica.

**Cada noche.** El flujo `.github/workflows/pronostico.yml` lo ejecuta en
GitHub Actions a las 2:17 a. m. contra la base de producción, con el secreto
`DATABASE_URL` del repositorio.

**Prophet y la red trabajan juntos.** Prophet solo conoce el
calendario y el histórico; la red sabe cómo está la sede ahora. La API toma
la estimación de la red para la hora siguiente y suma la diferencia a la
curva de Prophet, una diferencia que pierde 30 % de peso cada hora. Así un
domingo con la sede llena no aparece vacío solo porque los domingos suelen
estarlo.

En **Disponibilidad** se ve la gráfica: la ocupación esperada, el rango de
confianza, la curva original de Prophet y las horas en que la sede está
cerrada. Arriba resume la hora con más cupo en las próximas 12 horas, la
hora pico y cuántas horas estará casi llena.

![Pronóstico de 24 horas](capturas/44_pronostico.jpg)

## Red neuronal de ocupación

Un perceptrón multicapa 6-8-1 estima qué porcentaje de la sede estará ocupado
dentro de una hora. Sus entradas salen de
datos que el sistema ya registra: hora, día, festivo, ocupación actual,
ocupación de hace siete días y reservas en camino.

```bash
pip install -r ia/requirements.txt
python ia/entrenar_red.py --grafica   # entrena, muestra el error y guarda los pesos
```

El script escribe `backend/src/ia/pesos_red.json`. La API hace el cálculo en
Node.js con esos pesos, así que Python solo hace falta para reentrenar.
Resultado actual con 12 semanas de datos simulados: error medio de 2,67
puntos porcentuales, frente a 9,75 del modelo ingenuo (repetir la ocupación de
hace una semana).

Dónde se ve:

- **Administrador, pestaña Red neuronal:** las tres capas con la señal que pasa
  por cada neurona, las métricas y un simulador para mover cada entrada.
- **Cliente, al reservar:** la ocupación esperada. Si pasa del 90 % sugiere la
  sede con menos ocupación esperada. Nunca bloquea la reserva.
- **Disponibilidad:** la ocupación esperada de la sede o del tipo de vehículo elegido.

Cada predicción queda en la tabla `prediccion_ocupacion`. En una base creada
antes de esta versión, agréguela sin borrar datos con
`psql -U postgres -d parkway -f database/migracion_prediccion.sql`.

![Red neuronal](capturas/red-neuronal.png)
