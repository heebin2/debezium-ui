import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// During `npm run dev`, /api is proxied to the Go backend so the SPA and API
// share an origin just like they do in the embedded production build.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
  },
});
