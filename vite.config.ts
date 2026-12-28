import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// Dev: the Vite server proxies /api -> SHADOW core (:8787) and /mining-api -> SHADOW MINING (:8788),
// so the browser talks to a single origin (no CORS needed). Production: Caddy does the same routing.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "https://recyktronix.duckdns.org",
        changeOrigin: true,
        secure: true,
      },
      "/mining-api": {
        target: "https://mining.recyktronix.duckdns.org",
        changeOrigin: true,
        secure: true,
        rewrite: (p) => p.replace(/^\/mining-api/, ""),
      },
    },
  },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1500,
  },
});
