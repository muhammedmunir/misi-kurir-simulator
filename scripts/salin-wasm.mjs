// Pelan 046 langkah 2: salin wasm Rapier dari node_modules ke public/ supaya
// dimuat dengan fetch sebagai aset binari, bukan base64 dalam JS.
// Wasm TIDAK di-commit (lihat .gitignore) — ia aset binaan, jana semula dengan
// skrip ini (dipanggil automatik oleh `prebuild`).
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@dimforge", "rapier3d-compat", "rapier_wasm3d_bg.wasm");
const dest = join(root, "public", "rapier_wasm3d_bg.wasm");

if (!existsSync(src)) {
  console.error(`GAGAL: ${src} tidak wujud — jalankan \`npm install\` dahulu.`);
  process.exit(1);
}

mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log(`salin-wasm: ${statSync(dest).size} bait → public/rapier_wasm3d_bg.wasm`);