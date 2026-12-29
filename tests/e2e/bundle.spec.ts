import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(here, "..", "..");
// Nama unik setiap worker: --emptyOutDir GAGAL pada Windows (ENOTEMPTY) kerana
// Playwright fullyParallel melancarkan beberapa worker serentak di atas folder sama.
const outDir = resolve(root, `dist-bundle-test-${process.pid}`);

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

test.describe("bundle", () => {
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

  test("tiada enjin fizik dalam binaan: perlanggaran ialah kod sendiri", () => {
    const { jsChunks, entryChunks } = readBuild();
    expect(entryChunks.length, "index.html tidak merujuk chunk entry").toBeGreaterThan(0);
    expect(jsChunks.filter((c) => /rapier/i.test(c.text)).map((c) => c.name)).toEqual([]);
  });

  test("chunk JS dipisah sekurang-kurangnya 3 (three/react/permainan)", () => {
    const { jsChunks } = readBuild();
    expect(jsChunks.length, `chunk JS: ${jsChunks.map((c) => c.name).join(", ")}`).toBeGreaterThanOrEqual(3);
  });
});
