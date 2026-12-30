import { readFileSync, rmSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";
import { type Kamus, halamanDwibahasa, terjemah } from "./portal/terjemah";
import { musimPada, pilihMusim, salamMusim } from "./src/world/musim";

declare const process: { env: { VITE_BASE_PATH?: string; VITE_PORTAL?: string } };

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

/** Fail laman sendiri yang tidak bermakna di dalam portal, dan pautannya dalam halaman. */
const BUKAN_PORTAL = [
  "luar-talian.js",
  "manifest.json",
  "privasi.html",
  "terma.html",
  "privasi-en.html",
  "terma-en.html",
  "kredit-en.html",
  "aset/menu/kongsi.jpg",
  "models/mixamo",
];
const kamus = (): Kamus => JSON.parse(readFileSync(resolve("./portal/inggeris.json"), "utf8"));
const akar = resolve("./");
/** Setiap teks dalam `src/` dan `index.html` dibina dalam dua bahasa; `src/lib/bahasa.ts` menerangkan pilihannya. */
const bahasa: Plugin = {
  name: "bahasa",
  enforce: "pre",
  transform(kod, id) {
    const laluan = id.split("\\").join("/").replace(akar, "");
    if (!/^src\/.*\.tsx?$/.test(laluan)) return null;
    this.addWatchFile(resolve("./portal/inggeris.json"));
    return { code: terjemah(kod, laluan, kamus(), undefined, "dwibahasa"), map: null };
  },
};
const halamanBahasa: Plugin = {
  name: "halaman-bahasa",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      halamanDwibahasa(html, kamus()).replace(
        "%ASAL_EN%",
        process.env.VITE_PORTAL === "1" ? "!/^ms\\b/i.test(navigator.language)" : "false",
      ),
  },
};
/** Pembuka portal terus menjadi menu, jadi bar kemajuannya hanya muncul pada sambungan yang perlahan. */
const SLIP_LEWAT =
  "<style>.mula__slip { visibility: hidden; animation: slip-lewat 0s 5s forwards; } @keyframes slip-lewat { to { visibility: visible; } }</style>";
const portal: Plugin = {
  name: "portal",
  apply: () => process.env.VITE_PORTAL === "1",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\s*<link\b[^>]*(?:rel="manifest"|rel="apple-touch-icon")[^>]*>/g, "")
        .replace(/\s*<meta (?:property="og:|name="(?:twitter:|apple-|description))[^>]*>/g, "")
        .replace("</head>", `${SLIP_LEWAT}</head>`),
  },
  writeBundle: ({ dir }) => {
    for (const f of BUKAN_PORTAL) rmSync(`${dir}/${f}`, { force: true, recursive: true });
    writeFileSync(`${dir}/kredit.html`, readFileSync(resolve("./portal/kredit.html")));
  },
};

export default defineConfig({
  // Contract 037: base mesti dibaca terus daripada process.env (bukan pembolehubah perantaraan).
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [bahasa, react(), alamatLaman, musimPembuka, halamanBahasa, portal],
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
