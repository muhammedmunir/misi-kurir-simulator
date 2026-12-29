import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";
import { musimPada, pilihMusim, salamMusim } from "./src/world/musim";

declare const process: { env: { VITE_BASE_PATH?: string } };

const resolve = (p: string) =>
  decodeURIComponent(new URL(p, import.meta.url).pathname).replace(/^\/(?=[A-Za-z]:\/)/, "");

/** Alamat awam. Kad pratonton pautan (WhatsApp, Facebook) memerlukan alamat penuh, bukan laluan relatif. */
const LAMAN = "https://muhammedmunir.github.io/misi-kurir-simulator/";
const alamatLaman: Plugin = {
  name: "alamat-laman",
  transformIndexHtml: { order: "pre", handler: (html) => html.replaceAll("%LAMAN%", LAMAN) },
};

/** Skrin pembuka perlu tahu musimnya sebelum kod permainan tiba, jadi fungsi yang sama disalin ke dalam halaman. */
const musimPembuka: Plugin = {
  name: "musim-pembuka",
  transformIndexHtml: {
    order: "pre",
    handler: (html, { server }) =>
      html.replace("%MUSIM%", () =>
        [
          "(function () {",
          String(musimPada),
          String(pilihMusim),
          String(salamMusim),
          `var kini = new Date(), m = pilihMusim(${server ? "" : "navigator.webdriver ? "}location.search${server ? "" : ' : ""'}, navigator.webdriver, kini);`,
          "window.__musim = m && { nama: m, salam: salamMusim(m, kini) };",
          "})();",
        ].join("\n"),
      ),
  },
};

export default defineConfig({
  // Contract 037: base mesti dibaca terus daripada process.env (bukan pembolehubah perantaraan).
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react(), alamatLaman, musimPembuka],
  resolve: {
    alias: {
      "@": resolve("./src"),
    },
  },
  optimizeDeps: { entries: ["index.html"] },
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        // Pelan 046 langkah 4: pisahkan three dan react supaya kemas kini
        // permainan tidak memuat semula kedua-duanya.
        manualChunks(id) {
          const norm = id.split("\\").join("/");
          if (norm.includes("node_modules/three/")) return "three";
          if (/node_modules\/(react|react-dom|scheduler)\//.test(norm)) return "react";
          return null;
        },
      },
    },
  },
  server: {
    // Abaikan salinan aset binaan ujian dan bukti pelayar semasa mengesan perubahan sumber.
    watch: { ignored: ["**/dist*/**", "**/.playwright-mcp/**", "**/test-results/**"] },
    port: 5173,
    strictPort: true,
    cors: true,
  },
  preview: {
    port: 3000,
    strictPort: true,
  },
});
