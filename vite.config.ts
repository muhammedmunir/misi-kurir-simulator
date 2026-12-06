import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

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
function rapierWasmExternal(base: string): Plugin {
  return {
    name: "rapier-wasm-external",
    transform(code, id) {
      if (!id.split("\\").join("/").includes("@dimforge/rapier3d-compat/rapier.mjs")) return null;
      const marker = 'toByteArray("';
      const start = code.indexOf(marker);
      if (start === -1) {
        throw new Error(
          "rapier-wasm-external: penanda `toByteArray(\"` tidak ditemui dalam rapier.mjs — " +
            "versi @dimforge/rapier3d-compat mungkin berubah; kemas kini plugin ini.",
        );
      }
      const b64Start = start + marker.length;
      const end = code.indexOf('"', b64Start);
      if (end === -1) {
        throw new Error("rapier-wasm-external: petik penutup jujukan base64 tidak ditemui dalam rapier.mjs.");
      }
      const b64 = code.slice(b64Start, end);
      if (b64.length < 100_000) {
        throw new Error(
          `rapier-wasm-external: jujukan base64 terlalu pendek (${b64.length} aksara) — ` +
            "bukan wasm Rapier; versi paket mungkin berubah.",
        );
      }
      // Ganti SELURUH toByteArray("<b64>") dengan fetch; kekalkan ".buffer)}))"
      // asal di sekelilingnya (struktur invokeWasm wrapper).
      const replacement = `toByteArray(yield fetch(${JSON.stringify(`${base}rapier_wasm3d_bg.wasm`)}).then((r) => r.arrayBuffer())`;
      return {
        code: code.slice(0, start) + replacement + code.slice(end + 1),
        map: null,
      };
    },
  };
}

export default defineConfig({
  // Contract 037: base mesti dibaca terus daripada process.env (bukan pembolehubah perantaraan).
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react(), rapierWasmExternal(process.env.VITE_BASE_PATH ?? "/")],
  resolve: {
    alias: {
      "@": resolve("./src"),
    },
  },
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 3000,
  },
  server: {
    port: 3000,
    strictPort: true,
    cors: true,
  },
  preview: {
    port: 3000,
    strictPort: true,
  },
});