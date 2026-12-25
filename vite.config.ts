import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";
import { musimPada, pilihMusim, salamMusim } from "./src/world/musim";

declare const process: { env: { VITE_BASE_PATH?: string } };

const resolve = (p: string) =>
  decodeURIComponent(new URL(p, import.meta.url).pathname).replace(/^\/(?=[A-Za-z]:\/)/, "");

/**
 * Pelan 046: wasm Rapier terkahung sebagai base64 di dalam
 * node_modules/@dimforge/rapier3d-compat/rapier.mjs (string literal, bukan
 * import — Vite tidak dapat memisahkannya sendiri). Plugin ini menukar
 * jujukan base64 itu kepada fetch(RAPIER_WASM_URL) supaya wasm dimuat sebagai
 * aset binari dari public/. Jika penanda tidak ditemui (versi rapier berubah),
 * binaan GAGAL dengan mesej jelas — bukan senyap.
 */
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

function rapierWasmExternal(base: string): Plugin {
  return {
    name: "rapier-wasm-external",
    transform(code, id) {
      if (!id.split("\\").join("/").includes("@dimforge/rapier3d-compat/rapier.mjs")) return null;
      // Struktur asal: `yield xA(<recv>.toByteArray("<b64>").buffer)`. toByteArray ialah
      // PENYAHKOD base64 (memanggil A.indexOf); hantar ArrayBuffer padanya = ralat
      // "s.indexOf is not a function". xA ialah initWasm yang menerima Uint8Array/ArrayBuffer
      // terus. Ganti SELURUH ungkapan `<recv>.toByteArray("...").buffer` (receiver + panggilan
      // + suffix .buffer) dengan fetch, supaya `xA(` dan `)` penutup kekal → `xA(fetch(...))`.
      const match = code.match(/([A-Za-z_$][\w$]*)\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer/);
      if (!match) {
        throw new Error(
          'rapier-wasm-external: corak `<recv>.toByteArray("<b64>").buffer` tidak ditemui dalam rapier.mjs — ' +
            "versi @dimforge/rapier3d-compat mungkin berubah; kemas kini plugin ini.",
        );
      }
      if (match[2].length < 100_000) {
        throw new Error(
          `rapier-wasm-external: jujukan base64 terlalu pendek (${match[2].length} aksara) — bukan wasm Rapier; versi paket mungkin berubah.`,
        );
      }
      const replacement = `fetch(${JSON.stringify(`${base}rapier_wasm3d_bg.wasm`)}).then((r) => r.arrayBuffer())`;
      return {
        code: code.replace(match[0], replacement),
        map: null,
      };
    },
  };
}

export default defineConfig({
  // Contract 037: base mesti dibaca terus daripada process.env (bukan pembolehubah perantaraan).
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react(), alamatLaman, musimPembuka, rapierWasmExternal(process.env.VITE_BASE_PATH ?? "/")],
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
        // Pelan 046 langkah 4: pisahkan three/react/rapier supaya menu utama
        // tidak perlu memuat kod fizik.
        manualChunks(id) {
          const norm = id.split("\\").join("/");
          if (norm.includes("node_modules/three/")) return "three";
          if (/node_modules\/(react|react-dom|scheduler)\//.test(norm)) return "react";
          if (
            norm.includes("node_modules/@dimforge/rapier3d-compat/") ||
            norm.includes("node_modules/@react-three/rapier/")
          )
            return "rapier";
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
