// Binaan untuk portal permainan: laluan relatif, tanpa pelayan, Google, derma, radio atau pautan luar.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { build } from "vite";
import { terjemah } from "../portal/terjemah.ts";

const HAD_FAIL = 1500;
const HAD_MB = 50;
const keluar = process.argv[2] ?? "dist-portal";

/** Teks yang juga dipakai sebagai nama dalaman mudah tertukar sebelah pihak sahaja; semakan jenis menangkapnya. */
function semakJenis() {
  const kamus = JSON.parse(readFileSync("portal/inggeris.json", "utf8"));
  const akar = `${process.cwd().split("\\").join("/")}/`;
  const { config } = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, ".");
  const pilihan = {
    ...options,
    noEmit: true,
    incremental: false,
    composite: false,
    tsBuildInfoFile: undefined,
    types: ["vite/client", ...(options.types ?? [])],
  };
  const hos = ts.createCompilerHost(pilihan, true);
  const baca = hos.readFile.bind(hos);
  hos.getSourceFile = (nama, sasaran) => {
    const kod = baca(nama);
    if (kod === undefined) return undefined;
    const laluan = nama.split("\\").join("/").replace(akar, "");
    const teks = /^src\/.*\.tsx?$/.test(laluan) && !/\.d\.ts$/.test(laluan) ? terjemah(kod, laluan, kamus) : kod;
    return ts.createSourceFile(nama, teks, sasaran, true);
  };
  const punca = fileNames.filter((f) => !/\.test\.|\.ujian\.|__contract__/.test(f));
  return ts
    .getPreEmitDiagnostics(ts.createProgram(punca, pilihan, hos))
    .map((d) => `${d.file?.fileName.split("/src/").pop()}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
}
const ralatJenis = semakJenis();
if (ralatJenis.length) {
  console.error(`Terjemahan menukar nama dalaman:\n${ralatJenis.join("\n")}`);
  process.exit(1);
}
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
