// Binaan untuk portal permainan: laluan relatif, tanpa pelayan, Google, derma, radio atau pautan luar.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { build } from "vite";

const HAD_FAIL = 1500;
const HAD_MB = 50;
const keluar = process.argv[2] ?? "dist-portal";

Object.assign(process.env, {
  VITE_PORTAL: "1",
  VITE_BASE_PATH: "./",
  VITE_ONLINE_URL: "",
  VITE_GOOGLE_CLIENT_ID: "",
  VITE_SOKONGAN_URL: "",
});
await build({ build: { outDir: keluar, emptyOutDir: true }, logLevel: "warn" });

const fail = readdirSync(keluar, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name));
const mb = fail.reduce((a, f) => a + statSync(f).size, 0) / 1e6;
const masalah = [];
if (fail.length > HAD_FAIL) masalah.push(`${fail.length} fail melebihi ${HAD_FAIL}`);
if (mb > HAD_MB) masalah.push(`${mb.toFixed(1)} MB melebihi ${HAD_MB} MB`);
// Model Mixamo hanya ada pada komputer pembangun dan lesennya tidak membenarkan fail itu dikongsi.
if (fail.some((f) => /mixamo/i.test(f))) masalah.push("model Mixamo termasuk dalam binaan");
const html = readFileSync(join(keluar, "index.html"), "utf8");
for (const [, u] of html.matchAll(/(?:href|src)="(https?:[^"]+|\/[^"]*)"/g)) masalah.push(`alamat bukan relatif: ${u}`);
console.log(`${relative(".", keluar) || keluar}: ${fail.length} fail, ${mb.toFixed(1)} MB`);
if (masalah.length) {
  console.error(masalah.join("\n"));
  process.exit(1);
}
