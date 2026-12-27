import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "src"),
    },
  },
  server: {
    // `pnpm dev:server`. Without it the app works too, just "sin conexión".
    proxy: {
      "/sync": { target: "ws://127.0.0.1:8787", ws: true },
      "/auth": "http://127.0.0.1:8787",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["{src,server}/**/*.{test,spec}.{ts,tsx}"],
  },
});
