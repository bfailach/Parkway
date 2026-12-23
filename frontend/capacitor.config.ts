import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App de Android de Parkway (Capacitor).
 *
 * La app empaqueta el mismo frontend de React (carpeta dist) y habla con el
 * backend publicado, cuya dirección se fija al compilar con VITE_API_URL
 * (ver .env.android). Los complementos nativos dan la barra de estado, la
 * pantalla de inicio, el botón atrás, las notificaciones del sistema y el
 * inicio de sesión con Google.
 */
const config: CapacitorConfig = {
  appId: "co.parkway.app",
  appName: "Parkway",
  webDir: "dist",
  android: {
    // Fondo mientras carga la vista web: el mismo asfalto de la página.
    backgroundColor: "#0b0d10",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#000000",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
    },
    StatusBar: {
      overlaysWebView: false,
      style: "DARK",
      backgroundColor: "#0b0d10",
    },
    LocalNotifications: {
      smallIcon: "ic_stat_parkway",
      iconColor: "#2f6bff",
    },
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
      logLevel: 1,
    },
  },
};

export default config;
