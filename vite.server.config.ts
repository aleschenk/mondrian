import { defineConfig } from "vite";

/** Bundles the sync server into one file that runs without node_modules. */
export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: "server/main.ts",
    outDir: "dist-server",
    target: "node24",
  },
});
