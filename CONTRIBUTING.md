# Cómo contribuir a Parkway

Gracias por tu interés en Parkway. Los reportes de errores y las ideas son bienvenidos de cualquier persona. El código necesita un acuerdo previo, porque el proyecto [no es de código abierto](LICENSE).

## Reportar un error o proponer una idea

Abre un [issue](https://github.com/bfailach/Parkway/issues/new/choose) con una de las plantillas. Para un error, lo más útil son los pasos para repetirlo, tu rol, la versión y el dispositivo.

Los issues son públicos: no incluyas contraseñas, documentos, correos ni placas reales.

## Proponer código

La [licencia](LICENSE) no permite copiar ni modificar el código sin autorización por escrito de los titulares. Antes de empezar:

1. Abre un issue que explique el cambio.
2. Espera la autorización por escrito.
3. Sigue la sección [Desarrollo](README.md#desarrollo) del README para correr el proyecto.

## Pull requests

- Cada pull request resuelve una sola cosa y enlaza su issue.
- El código, los comentarios, los commits y los textos de la interfaz van en español.
- Las reglas de negocio van en `backend/src/services` y el acceso a datos en `backend/src/repositories`, con SQL parametrizado.
- Agrega o actualiza las pruebas de `backend/tests` si cambias una regla. La cobertura de los servicios no puede bajar de 60 %.
- Si cambias la interfaz, revísala en modo oscuro y claro, y en el celular.
- Anota en **Sin publicar** de [CHANGELOG.md](CHANGELOG.md) los cambios que nota el usuario.

Antes de enviarlo, corre las pruebas y compila el frontend:

```sh
npm test --prefix backend
npm run test:integracion --prefix backend
npm run build --prefix frontend
```

## Imágenes del README

`scripts/readme_arte.py` dibuja la portada, los roles y el recorrido de una visita con las tipografías y los colores de la app. Si cambia el diseño, ajusta el script y vuelve a correrlo:

```sh
npm install --prefix frontend
pip install fonttools brotli uharfbuzz
python3 scripts/readme_arte.py
```

## Publicar una versión (mantenedores)

1. Sube `version` en `frontend/package.json`.
2. Pasa las notas de **Sin publicar** a una sección `## [x.y.z] - AAAA-MM-DD` en `CHANGELOG.md`.
3. Lleva el cambio a `main`.

El flujo **Android** ve que esa versión no tiene etiqueta, compila la app y publica `vx.y.z` en GitHub Releases. Los detalles de la firma están en [docs/ANDROID.md](docs/ANDROID.md).
