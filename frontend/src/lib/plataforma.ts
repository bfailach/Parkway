import { Capacitor } from "@capacitor/core";

/**
 * Diferencias entre la versión web y la app de Android.
 *
 * En la web, el frontend sale del mismo servidor que la API, así que basta con
 * rutas relativas (/api/...). En la app, la página corre dentro del teléfono
 * (https://localhost) y la API está en el servidor publicado: su dirección se
 * fija al compilar con VITE_API_URL (ver .env.android).
 */
export const esAppNativa = Capacitor.isNativePlatform();

/** Origen de la API sin barra final, o "" cuando es el mismo del frontend. */
export const ORIGEN_API = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");

/** URL completa de una ruta de la API, por ejemplo urlApi("/auth/me"). */
export const urlApi = (ruta: string) => `${ORIGEN_API}/api${ruta}`;

/** URL del WebSocket de la API (ws:// o wss:// según el origen). */
export function urlWebSocket(ruta: string): string {
  if (ORIGEN_API) return ORIGEN_API.replace(/^http/i, "ws") + ruta;
  return `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}${ruta}`;
}

/** Origen público del sitio web (para enlaces que se comparten, como el del QR). */
export const ORIGEN_WEB = ORIGEN_API || (typeof window !== "undefined" ? window.location.origin : "");
