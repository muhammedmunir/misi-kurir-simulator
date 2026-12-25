import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

// Pelan 046: wasm Rapier mesti menjadi aset binari di public/, bukan base64 dalam JS.
const here = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(here, "..", "..");
// Nama unik setiap worker: --emptyOutDir GAGAL pada Windows (ENOTEMPTY) kerana
// Playwright fullyParallel melancarkan beberapa worker serentak di atas folder sama.
const outDir = resolve(root, `dist-bundle-test-${process.pid}`);
const wasmPath = join(root, "public", "rapier_wasm3d_bg.wasm");
const EXPECTED_WASM_BYTES = 1_569_397;

// Dibaca setiap kali (bukan pada masa modul): Playwright mengimport fail ini
// sebelum beforeAll melengkapkan binaan.
function readBuild() {
  const assetsDir = join(outDir, "assets");
  const jsChunks = existsSync(assetsDir)
    ? readdirSync(assetsDir)
        .filter((f) => f.endsWith(".js"))
        .map((f) => ({ name: f, text: readFileSync(join(assetsDir, f), "utf8") }))
    : [];
  const entryHtml = readFileSync(join(outDir, "index.html"), "utf8");
  const entryChunks = [...entryHtml.matchAll(/assets\/(index-[^"']+\.js)/g)].map((m) => m[1]);
  return { jsChunks, entryChunks };
}

test.describe("bundle Rapier wasm (pelan 046)", () => {
  test.beforeAll(() => {
    // npx tidak boleh di-spawn pada Windows (shell = false); panggil vite.js secara terus.
    execFileSync(
      process.execPath,
      [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--outDir", outDir, "--emptyOutDir"],
      { cwd: root, stdio: "pipe", timeout: 300_000 },
    );
  });

  test.afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  test("tiada chunk JS dengan jujukan base64 >= 100,000 aksara", () => {
    const { jsChunks } = readBuild();
    const offenders = jsChunks.filter((c) => /[A-Za-z0-9+/]{100000,}/.test(c.text)).map((c) => c.name);
    expect(offenders, `chunk dengan base64 besar: ${offenders.join(", ")}`).toEqual([]);
  });

  test("wasm wujud sebagai aset binari dengan saiz tepat", () => {
    expect(existsSync(wasmPath), `wasm tiada di ${wasmPath} — jalankan scripts/salin-wasm.mjs`).toBe(true);
    expect(statSync(wasmPath).size).toBe(EXPECTED_WASM_BYTES);
  });

  test("chunk entry tidak memuat kod rapier3d-compat", () => {
    const { jsChunks, entryChunks } = readBuild();
    expect(entryChunks.length, "index.html tidak merujuk chunk entry").toBeGreaterThan(0);
    for (const name of entryChunks) {
      const chunk = jsChunks.find((c) => c.name === name);
      expect(chunk, `chunk ${name} tiada dalam assets/`).toBeDefined();
      expect(
        chunk?.text.includes("@dimforge/rapier3d-compat") ?? false,
        `chunk entry ${name} masih mengandungi rapier3d-compat`,
      ).toBe(false);
    }
  });

  test("chunk JS dipisah sekurang-kurangnya 3 (three/react/rapier)", () => {
    const { jsChunks } = readBuild();
    expect(jsChunks.length, `chunk JS: ${jsChunks.map((c) => c.name).join(", ")}`).toBeGreaterThanOrEqual(3);
  });
});
