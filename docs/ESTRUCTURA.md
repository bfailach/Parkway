# Estructura del repositorio

```text
Parkway/
├── database/
│   ├── schema.sql          # Tablas, claves, restricciones e índices
│   ├── seed.sql            # Usuarios, dos sedes (una de dos pisos), 71 espacios y tarifas
│   ├── demo.sql            # 12 semanas de historia, vehículos dentro, reservas y bitácora de ejemplo
│   ├── migracion_prediccion.sql  # Agrega la tabla de predicciones a una base existente
│   ├── migracion_tiempo_real.sql # Agrega el aviso de cambios en tiempo real a una base existente
│   ├── migracion_pronostico.sql  # Agrega las tablas del pronóstico; el script la ejecuta solo
│   ├── migracion_pagos.sql       # Agrega pagos, comprobantes y anulaciones a una base existente
│   ├── migracion_distribuida.sql # Agrega la tabla de eventos (outbox) de la arquitectura distribuida
│   ├── migracion_recuperacion.sql # Recuperación de contraseña
│   ├── migracion_integridad.sql   # Una sola reserva activa por placa y por espacio
│   ├── migracion_verificacion.sql # Verificación del correo al crear la cuenta
│   └── migracion_normativa.sql   # Topes tarifarios (Decreto 026 de 2026), autorizaciones de datos (Ley 1581), QR, reclamos y Google
├── ia/
│   ├── entrenar_red.py     # Entrena la red neuronal 6-8-1 y exporta los pesos
│   └── pronostico_prophet.py # Pronóstico de 24 horas con Prophet, guardado en la base
├── backend/
│   ├── src/
│   │   ├── routes/         # Rutas Express por módulo (auth, catálogos, estacionamiento, cliente, admin)
│   │   ├── controllers/    # Reciben la petición y responden
│   │   ├── services/       # Reglas de negocio: ingreso, salida, reservas, horarios, sedes, usuarios, acceso, tarifas
│   │   ├── validators/     # Validación de datos de entrada
│   │   ├── repositories/   # Acceso a datos con SQL parametrizado
│   │   ├── transactions/   # Gestor de transacciones (BEGIN/COMMIT/ROLLBACK y bitácora)
│   │   ├── middlewares/    # JWT, roles y manejo de errores
│   │   ├── ia/             # Red neuronal: pesos entrenados y cálculo hacia adelante
│   │   ├── distribuido/    # Redis, RabbitMQ, outbox, circuit breaker y llaves ES256
│   │   ├── tiempoReal/     # WebSocket y escucha de los avisos de PostgreSQL
│   │   └── index.ts        # Arranque y expiración periódica de reservas
│   ├── tests/              # Pruebas unitarias; integracion/ con las de los servicios contra PostgreSQL
│   └── scripts/            # Pruebas de concurrencia, de carga y de la arquitectura distribuida
├── servicios/eventos/      # Microservicio consumidor de eventos (RabbitMQ)
├── frontend/
│   ├── src/
│   │   ├── pages/          # Una pantalla por función (cliente/ y admin/ por rol)
│   │   ├── components/     # Placa, Tiquete, Selector, QR, apariencia, notificaciones, diálogos
│   │   ├── three/          # Escena 3D del parqueadero
│   │   └── lib/            # Cliente de la API, plataforma (web o Android), formatos, rutas y tarifa
│   ├── android/            # Proyecto nativo de Android (Capacitor)
│   ├── assets/             # Imagen de la pantalla de inicio de la app
│   └── capacitor.config.ts # Configuración de la app de Android
├── despliegue/             # Gateway Nginx y scripts de PostgreSQL del clúster
├── scripts/                # readme_arte.py: dibuja las imágenes del README
├── docker-compose.yml      # Clúster distribuido
├── render.yaml             # Servicio web y base de datos
├── package.json            # Compila y arranca todo desde la raíz
└── docs/
    ├── ANDROID.md                  # App de Android: compilación, firma y publicación
    ├── API.md                      # Rutas, permisos y errores
    ├── ARQUITECTURA.md             # Clúster distribuido con Docker Compose
    ├── FRONTEND.md                 # Pantallas, 3D y diseño
    ├── ESTRUCTURA.md               # Este documento
    ├── PREDICCION.md               # Prophet y la red neuronal
    ├── PRUEBAS.md                  # Pruebas de concurrencia, carga y cobertura
    ├── REGLAS.md                   # Reglas de negocio, normativa, avisos y reportes
    ├── TIEMPO_REAL.md              # Avisos de PostgreSQL y WebSocket
    ├── DISENO.md                   # Revisión de accesibilidad y uso en celular
    ├── INSTALACION_WINDOWS.md      # Instalación paso a paso en Windows
    ├── diagramas/                  # Diagramas de arquitectura, componentes y secuencia
    ├── imagenes/                   # Imágenes y demostración del README
    └── capturas/                   # Capturas de la interfaz
```
