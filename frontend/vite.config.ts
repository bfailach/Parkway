import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, las peticiones a /api se envían al backend en el puerto 3000.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // El 3D se carga aparte y por piezas: Three.js lo comparten la maqueta
        // y la vista del vehículo; React Three Fiber solo lo usa la maqueta.
        manualChunks(id) {
          // React va aparte para que la primera página no arrastre piezas del 3D.
          if (/node_modules\/(react|react-dom|scheduler)\/|vite\/preload-helper|commonjsHelpers/.test(id)) return "react";
          if (/node_modules\/three\//.test(id)) return "three";
          if (/node_modules\/(postprocessing|n8ao|@react-three\/postprocessing)\//.test(id)) return "efectos";
          if (/node_modules\/(@react-three\/fiber|react-reconciler|its-fine|zustand|suspend-react)\//.test(id)) return "fiber";
        },
      },
    },
  },
  server: {
    port: 5173,
    // ws: true también reenvía el WebSocket de /api/tiempo-real.
    proxy: { "/api": { target: process.env.VITE_API_PROXY || "http://localhost:3000", ws: true } },
  },
});
