import { App } from "@capacitor/app";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { esAppNativa } from "./plataforma";

/**
 * Funciones de la app de Android. En la web no hacen nada o usan la API del
 * navegador, así que el resto del frontend las llama sin preguntar en qué
 * plataforma está.
 */

// ---------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------

/** Lo que dura la animación de la pantalla de inicio (scripts/inicio_android.py). */
const INICIO_MS = 850;

let avisarInicio = () => {};
/**
 * Se cumple cuando se retira la pantalla de inicio de Android. En la web, de
 * inmediato. La bienvenida espera esto para no animarse detrás de ella.
 */
export const pantallaDeInicioLista: Promise<void> = esAppNativa ? new Promise((listo) => (avisarInicio = listo)) : Promise.resolve();

async function retirarPantallaDeInicio() {
  // La página puede cargar antes de que la señal termine de desdoblarse.
  await new Promise((r) => setTimeout(r, Math.max(0, INICIO_MS - performance.now())));
  await SplashScreen.hide().catch(() => undefined);
  avisarInicio();
}

/**
 * Barra de estado del color del fondo. En Android 15 o superior la app se
 * dibuja de borde a borde: la barra es transparente, se ve el fondo de la
 * página y styles.css reserva su espacio (--zona-arriba). Aquí solo se
 * piden íconos claros.
 */
function pintarBarraDeEstado() {
  StatusBar.setBackgroundColor({ color: "#0b0d10" })
    .catch(() => undefined)
    .then(() => StatusBar.setStyle({ style: Style.Dark }))
    .catch(() => undefined);
}

/** Lleva un enlace de Parkway (por ejemplo, el del QR de la portería) a su pantalla. */
function abrirEnlace(url: string) {
  try {
    const u = new URL(url);
    if (u.hash) window.location.hash = u.hash;
  } catch {
    /* enlace no válido: se ignora */
  }
}

/**
 * Prepara la app nativa: barra de estado, botón atrás, enlaces de QR y
 * pantalla de inicio. Se llama una vez, antes de dibujar la interfaz.
 */
export function iniciarAppNativa() {
  if (!esAppNativa) return;
  document.documentElement.classList.add("app-nativa");

  pintarBarraDeEstado();

  // Atrás: primero cierra la ventana abierta, luego vuelve a la pantalla
  // anterior y, en la bienvenida o en el inicio del panel, deja la app en segundo plano.
  App.addListener("backButton", ({ canGoBack }) => {
    const dialogo = document.querySelector<HTMLDialogElement>("dialog[open]");
    if (dialogo) return dialogo.close();
    const enBienvenida = /^#?\/?$/.test(window.location.hash);
    // En el panel, la primera sección es el inicio: desde ahí la app se minimiza.
    if (window.location.hash === "#/panel") {
      if (!window.dispatchEvent(new CustomEvent("parkway:atras", { cancelable: true }))) return;
    } else if (canGoBack && !enBienvenida) return window.history.back();
    App.minimizeApp().catch(() => App.exitApp());
  });

  // Un QR de entrada escaneado con la cámara del teléfono abre la app.
  App.addListener("appUrlOpen", ({ url }) => abrirEnlace(url));
  App.getLaunchUrl()
    .then((r) => r?.url && abrirEnlace(r.url))
    .catch(() => undefined);

  window.addEventListener("load", retirarPantallaDeInicio);
}

// ---------------------------------------------------------------------
// Archivos
// ---------------------------------------------------------------------

/** Guarda un archivo de texto (por ejemplo, un CSV) y abre el menú de compartir. */
export async function compartirArchivo(nombre: string, contenido: string): Promise<void> {
  const { uri } = await Filesystem.writeFile({ path: nombre, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: nombre, url: uri, dialogTitle: "Guardar o enviar el reporte" });
}

// ---------------------------------------------------------------------
// Notificaciones del sistema
// ---------------------------------------------------------------------

export type PermisoNotificaciones = "granted" | "denied" | "default" | "no-soportado";

/** Permiso actual de notificaciones (en la app, el de Android). */
export async function permisoNotificaciones(): Promise<PermisoNotificaciones> {
  if (esAppNativa) {
    const { display } = await LocalNotifications.checkPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "default";
  }
  return typeof Notification === "undefined" ? "no-soportado" : Notification.permission;
}

/** Valor inicial del permiso para la web; en la app se actualiza con permisoNotificaciones(). */
export const permisoNotificacionesWeb = (): PermisoNotificaciones =>
  esAppNativa ? "default" : typeof Notification === "undefined" ? "no-soportado" : Notification.permission;

export async function pedirPermisoNotificaciones(): Promise<PermisoNotificaciones> {
  if (esAppNativa) {
    const { display } = await LocalNotifications.requestPermissions();
    return display === "granted" ? "granted" : "denied";
  }
  if (typeof Notification === "undefined") return "no-soportado";
  return Notification.requestPermission();
}

let siguienteNotificacion = 1;

/**
 * Muestra una notificación del sistema si hay permiso y la pantalla no está a
 * la vista (con Parkway abierto basta el aviso dentro de la página).
 */
export function notificarSistema(titulo: string, texto: string) {
  if (document.visibilityState === "visible") return;
  if (esAppNativa) {
    LocalNotifications.schedule({
      notifications: [{ id: siguienteNotificacion++, title: titulo, body: texto }],
    }).catch(() => undefined);
    return;
  }
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification(titulo, { body: texto, icon: "/favicon.svg", tag: titulo });
  } catch {
    /* algunos navegadores solo permiten notificaciones desde un service worker */
  }
}
