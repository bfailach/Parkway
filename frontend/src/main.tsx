import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AvisoConexion } from "./components/Instalar";
import { PanelDiagnostico } from "./components/Diagnostico";
import "./lib/diagnostico";
import { registrarServiceWorker } from "./lib/pwa";
import { iniciarAppNativa } from "./lib/nativo";
import "@fontsource/big-shoulders-display/700.css";
import "@fontsource/big-shoulders-display/800.css";
import "@fontsource/big-shoulders-display/900.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "./styles.css";
import "./ajuste.css";

// iPhone y iPad acercan la página al tocar un campo con letra de menos de 16 px.
// Con maximum-scale no lo hacen, y el usuario puede seguir acercando con dos dedos.
// En Android ese valor bloquearía el zoom, así que solo se pone en iOS.
if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
  document.querySelector('meta[name="viewport"]')?.setAttribute("content", "width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover");
}

// Aplicación instalable (PWA): solo en producción y fuera de la app nativa.
registrarServiceWorker();
// App de Android: barra de estado, botón atrás y enlaces de los QR.
iniciarAppNativa();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AvisoConexion />
    <App />
    <PanelDiagnostico />
  </StrictMode>
);
