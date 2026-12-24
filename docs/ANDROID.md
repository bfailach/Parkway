# App de Android

La app de Android es el mismo frontend de React empaquetado con
[Capacitor](https://capacitorjs.com). Se instala desde un APK o desde Google
Play, abre sin barra del navegador y usa funciones del teléfono que la versión
web no tiene. Habla con el mismo backend que la web, así que los cupos, las
reservas y los pagos son los mismos en las dos.

| Bienvenida | Mi parqueo | Disponibilidad |
| --- | --- | --- |
| ![Bienvenida en Android](capturas/android_01_bienvenida.png) | ![Mi parqueo en Android](capturas/android_02_mi_parqueo.png) | ![Disponibilidad en Android](capturas/android_03_disponibilidad.png) |

## Qué agrega a la versión web

| Función | Cómo funciona en la app |
| --- | --- |
| Ícono y pantalla de inicio | Ícono adaptable de Android y pantalla de inicio con el logo de Parkway, que se desdobla en Android 12 o superior. En versiones anteriores aparece ya desdoblado. |
| Primera pantalla | En lugar de la portada de la web, abre una bienvenida con **Crear cuenta**, **Ingresar** y Google. La señal azul se desdobla al abrir la app y su esquina se puede levantar; de fondo, muy tenue, se desplaza el plano de un parqueadero. Con movimiento reducido no hay animación. Debajo de la esquina están los cupos libres en ese momento, sumados entre las sedes abiertas; si no se pueden consultar, no se muestra ningún número. Con la sesión iniciada va directo al panel. |
| Barra de estado | Toma el color oscuro del fondo de la app, con íconos claros. |
| Botón atrás | Cierra la ventana abierta, vuelve a la pantalla anterior y, en la bienvenida o en el inicio del panel, deja la app en segundo plano. |
| Notificaciones del sistema | Los avisos de tiempo, valor, reserva y portería llegan como notificaciones de Android cuando la app está en segundo plano. |
| Lectura del QR de entrada | La cámara del teléfono lee el QR de la portería dentro de la app. |
| Enlaces del QR | Si el cliente escanea el QR con la cámara del sistema, el enlace abre la app en lugar del navegador (Android App Links). |
| Inicio de sesión con Google | Usa el selector de cuentas de Android (Credential Manager). Google no permite iniciar sesión dentro de una vista web. |
| Reportes en CSV | El botón **Descargar CSV** abre el menú de compartir de Android para guardar el archivo o enviarlo. |

En la web todo sigue igual: el botón **Instalar la app** (PWA), las
notificaciones del navegador y la descarga directa del CSV. El código decide
en tiempo de ejecución con `esAppNativa` (`frontend/src/lib/plataforma.ts`), y
las funciones nativas están en `frontend/src/lib/nativo.ts`.

## Descargar el APK

La última versión está en
[GitHub Releases](https://github.com/bfailach/Parkway/releases/latest): abra el
enlace en el teléfono, descargue el APK y permita instalar apps de esa fuente.

Cada cambio en `frontend/` que llega a `main` compila la app en GitHub
Actions (flujo **Android**). Si la versión de `frontend/package.json` todavía
no está publicada, el mismo flujo crea la etiqueta `v<versión>` y la versión
en GitHub Releases con el APK (y el AAB para Google Play si hay firma). Si ya
está publicada, el APK de prueba queda en los artefactos de la ejecución.

Para publicar una versión nueva, suba el número en `frontend/package.json`
(por ejemplo de `1.0.0` a `1.1.0`) y lleve el cambio a `main`.

## Compilar en el computador

Requisitos: Node.js 24, JDK 21 y Android Studio (o el SDK de Android con la
plataforma 37).

```bash
cd frontend
npm install
npm run build:android      # compila el frontend en modo android y lo copia al proyecto nativo
npm run android:abrir      # abre el proyecto en Android Studio
```

Desde Android Studio se corre en un emulador o en un teléfono conectado. Sin
Android Studio, el APK de depuración sale con Gradle:

```bash
cd frontend/android
./gradlew assembleDebug    # en Windows: gradlew.bat assembleDebug
# APK en app/build/outputs/apk/debug/app-debug.apk
```

### Backend al que se conecta

La app no sirve la API: la busca en la dirección de `VITE_API_URL`, que se fija
al compilar. El valor por defecto está en `frontend/.env.android`. Para probar
contra un backend en el computador desde el emulador de Android:

```bash
VITE_API_URL=http://10.0.2.2:3000 npm run build:android
```

En GitHub Actions, la variable del repositorio `PARKWAY_API_URL` reemplaza el
valor de `.env.android`.

## Firma y publicación

Sin llave de firma, el flujo genera un APK de depuración, que se instala para
pruebas. Para publicar:

1. Cree la llave una sola vez y guárdela fuera del repositorio:

   ```bash
   keytool -genkeypair -v -keystore parkway.jks -alias parkway \
     -keyalg RSA -keysize 4096 -validity 10000
   ```

2. En GitHub, en **Settings > Secrets and variables > Actions**, agregue:

   | Secreto | Valor |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | El archivo `parkway.jks` en base64 (`base64 -w0 parkway.jks`) |
   | `ANDROID_KEYSTORE_PASSWORD` | Contraseña del keystore |
   | `ANDROID_KEY_ALIAS` | `parkway` |
   | `ANDROID_KEY_PASSWORD` | Contraseña de la llave |

3. Suba la versión en `frontend/package.json` y lleve el cambio a `main`.
   El flujo compila el APK y el AAB firmados con ese número y los adjunta a
   la versión nueva de GitHub Releases. El AAB es el que se sube a Google
   Play Console. (Una etiqueta `v*` creada a mano hace lo mismo.)

## Inicio de sesión con Google en la app

El backend verifica el token de Google con el mismo `GOOGLE_CLIENT_ID` de la
web. Para que Android lo entregue, Google Cloud necesita además un cliente
OAuth de tipo **Android** en el mismo proyecto:

1. En Google Cloud, **Google Auth Platform > Clientes > Crear cliente >
   Android**.
2. Nombre del paquete: `co.parkway.app`.
3. Huella SHA-1 del certificado con que se firma la app:
   `keytool -list -v -keystore parkway.jks -alias parkway`. Si la app se
   distribuye por Google Play, agregue también la huella de la llave de firma
   de Play (Play Console > Integridad de la app).

No hace falta cambiar nada en el código: la app usa el Client ID web que le
da el backend.

## Enlaces del QR (App Links)

El QR de la portería lleva un enlace al sitio web
(`https://<dominio>/#/qr/<token>`). Para que Android lo abra en la app:

1. En el backend, defina `ANDROID_CERT_SHA256` con la huella SHA-256 del
   certificado de firma (la misma salida de `keytool -list -v`; si hay varias,
   separadas por coma). El backend publica `/.well-known/assetlinks.json` con
   esa huella.
2. El dominio de los enlaces se fija al compilar con
   `-PappLinkHost=<dominio>` (por defecto, el del backend publicado).

Sin esa configuración, el QR abre la versión web, que funciona igual.

## Íconos y pantalla de inicio

El ícono es azul de borde a borde, porque cada teléfono lo recorta a su propia
forma. En Android es un vector: el color está en
`res/values/ic_launcher_background.xml` y la P en
`res/drawable/ic_launcher_foreground.xml`. Los íconos en PNG (web instalada,
iPhone y respaldo de Android) los dibuja `scripts/iconos.py`. El logo de la
pantalla de inicio es un vector que dibuja `scripts/inicio_android.py`. Si algo
cambia, regenere los recursos:

```bash
cd frontend
pip install cairosvg
npm run android:iconos   # íconos en PNG
python3 ../scripts/inicio_android.py   # pantalla de inicio
```

El ícono de las notificaciones es un vector en
`android/app/src/main/res/drawable/ic_stat_parkway.xml`.
