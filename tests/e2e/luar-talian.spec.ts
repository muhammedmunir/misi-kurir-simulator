import { existsSync, readFileSync } from "node:fs";
import { type Server, createServer } from "node:http";
import { extname, join } from "node:path";
import { type Page, expect, test } from "@playwright/test";

/**
 * Main luar talian (Pelan 058) terhadap binaan Pages: `VITE_BASE_PATH=/misi-kurir-simulator/ npm run build`.
 * Pelayan sebenar dimatikan, kerana mod luar talian Playwright tidak meliputi pekerja perkhidmatan.
 */
const BINAAN = process.env.MKS_BINAAN ?? "dist";
const ASAS = "/misi-kurir-simulator/";
const JENIS: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const halaman = existsSync(join(BINAAN, "index.html")) ? readFileSync(join(BINAAN, "index.html"), "utf8") : "";
const kunciAsal = /assets\/(index-[\w-]+)\.js/.exec(halaman)?.[1] ?? "";

let pelayan: Server;
let port = 0;
let kunci = kunciAsal;

async function hidupkan() {
  pelayan = createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    const nama = laluan.startsWith(ASAS) ? laluan.slice(ASAS.length) || "index.html" : "";
    // Versi baharu: kandungan yang sama di bawah nama skrip utama yang lain.
    const fail = join(BINAAN, nama.replace(kunci, kunciAsal));
    if (!nama || nama.includes("..") || !existsSync(fail)) return res.writeHead(404).end();
    const isi = nama === "index.html" ? halaman.replaceAll(kunciAsal, kunci) : readFileSync(fail);
    res.writeHead(200, { "content-type": JENIS[extname(fail)] ?? "application/octet-stream" }).end(isi);
  });
  await new Promise<void>((siap) => pelayan.listen(port, "127.0.0.1", siap));
  const alamat = pelayan.address();
  port = typeof alamat === "object" && alamat ? alamat.port : port;
}
async function matikan() {
  pelayan.closeAllConnections();
  await new Promise((siap) => pelayan.close(siap));
}

const versiSiap = (page: Page) =>
  page.evaluate(async () => {
    const r = await (await caches.open("mks-keadaan")).match(`${new URL("./", location.href).href}__siap`);
    return r ? r.text() : null;
  });
const menu = (page: Page) => page.getByRole("button", { name: /Permainan Baru/ });

test("dibuka dan dimainkan tanpa internet, kemudian menerima versi baharu", async ({ page }) => {
  test.skip(
    !halaman.includes(`${ASAS}assets/`) || !existsSync(join(BINAAN, "luar-talian.js")),
    "Bina dahulu dengan VITE_BASE_PATH=/misi-kurir-simulator/",
  );
  test.setTimeout(300_000);
  await hidupkan();
  try {
    const alamat = `http://127.0.0.1:${port}${ASAS}`;
    await page.goto(alamat);
    await expect(page.locator("#mula")).toHaveCount(0, { timeout: 90_000 });
    await expect.poll(() => versiSiap(page), { timeout: 60_000 }).toBe(kunciAsal);

    await matikan();
    await page.goto(alamat);
    await expect(page.locator("#mula")).toHaveCount(0, { timeout: 90_000 });
    await menu(page).click();
    await page.getByPlaceholder("Nama kurier...").fill("Kurier Ujian");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    await expect(page.locator(".minimap__canvas")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".skrin-ralat")).toHaveCount(0);

    kunci = "index-VersiBaharu";
    await hidupkan();
    await page.goto(alamat);
    await expect(page.locator(`script[src*="${kunci}"]`)).toHaveCount(1);
    await expect.poll(() => versiSiap(page), { timeout: 120_000 }).toBe(kunci);
    expect((await page.evaluate(() => caches.keys())).sort()).toEqual([`mks-${kunci}`, "mks-keadaan"].sort());
  } finally {
    await matikan();
  }
});
