import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const di = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: di("."),
  base: "./",
  publicDir: di("./public"),
  cacheDir: di("../node_modules/.vite-sudut"),
  resolve: { alias: { postprocessing: di("./vendor/postprocessing-kosong.js") } },
  build: { target: "es2022", outDir: di("../dist-sudut"), emptyOutDir: true, chunkSizeWarningLimit: 6000 },
  server: { port: 5190, strictPort: true },
});
