import { expect, test } from "@playwright/test";

// Borang maklum balas dibuka dari Tetapan (Pelan 033). Tiada data
// dihantar ke luar peranti — pemain memuat turun .json dan menghantar sendiri.
const MENU_BUTTON = "Maklum balas";

async function bukaBorang(page: import("@playwright/test").Page) {
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: "Tetapan" }).click();
  await page.getByRole("button", { name: MENU_BUTTON }).click();
  await expect(page.getByRole("heading", { name: "Maklum balas" })).toBeVisible();
}

test("butang Hantar disabled sampai ada penilaian", async ({ page }) => {
  await bukaBorang(page);
  const hantar = page.getByRole("button", { name: "Hantar" });
  await expect(hantar).toBeDisabled();

  await page.getByRole("button", { name: "4 - jelas" }).click();
  await expect(hantar).toBeEnabled();
});

test("hantar borang lengkap lalu mesej sah dipaparkan", async ({ page }) => {
  await bukaBorang(page);
  await page.getByRole("button", { name: "2 - mengelirukan" }).click();
  await page.getByRole("checkbox", { name: "Tak tahu ke mana nak pergi" }).check();
  await page.getByLabel("Nota (pilihan)").fill("Susah cari rumah penerima.");

  await page.getByRole("button", { name: "Hantar" }).click();

  await expect(page.getByRole("status")).toContainText("Terima kasih");
});

test("nota dihadkan 300 aksara dan kiraan aksara berubah", async ({ page }) => {
  await bukaBorang(page);
  const nota = page.getByLabel("Nota (pilihan)");
  await expect(page.getByText("0 / 300")).toBeVisible();

  await nota.fill("a".repeat(300));
  await expect(page.getByText("300 / 300")).toBeVisible();
  expect(await nota.inputValue()).toHaveLength(300);
});

test("muat turun .json mengandungi appVersion dan entri yang dihantar", async ({ page }) => {
  await bukaBorang(page);
  await page.getByRole("button", { name: "5 - senang" }).click();
  await page.getByRole("button", { name: "Hantar" }).click();
  await expect(page.getByRole("status")).toContainText("Terima kasih");

  const muatan = page.waitForEvent("download");
  await page.getByRole("button", { name: "Muat turun .json" }).click();
  const fail = await muatan;
  expect(fail.suggestedFilename()).toMatch(/^maklum-balas.*\.json$/);

  const stream = await fail.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const isi = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
    appVersion: string;
    entries: { rating: number; confusion: string[]; appVersion: string }[];
  };

  expect(isi.appVersion).toMatch(/^\d+\.\d+\.\d+/);
  expect(isi.entries).toHaveLength(1);
  expect(isi.entries[0].rating).toBe(5);
  expect(isi.entries[0].appVersion).toBe(isi.appVersion);
});

test("tiada permintaan keluar semasa hantar atau eksport", async ({ page }) => {
  // Aset statik app (font, JS, CSS) diabaikan. Yang diukur: tiada permintaan
  // yang bermula SEMASA pemain menghantar atau memuat turun.
  const luar: string[] = [];
  page.on("request", (r) => {
    const url = r.url();
    if (url.startsWith("http://localhost:5180") || url.startsWith("data:") || url.startsWith("blob:")) return;
    luar.push(url);
  });

  await bukaBorang(page);
  // Tunggu borang benar-benar siap supaya permintaan aset tidak kira kemudian.
  await expect(page.getByRole("button", { name: "Muat turun .json" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  luar.length = 0;
  await page.getByRole("button", { name: "3 - biasa" }).click();
  await page.getByRole("button", { name: "Hantar" }).click();
  await expect(page.getByRole("status")).toContainText("Terima kasih");
  const muatan = page.waitForEvent("download");
  await page.getByRole("button", { name: "Muat turun .json" }).click();
  await muatan;

  expect(luar).toEqual([]);
});

test("simpanan permainan v1 masih dibaca selepas DB_VERSION naik ke 2", async ({ page }) => {
  // Kitaran penuh: main, simpan, muat semula, teruskan. Jika stor "saves"
  // rosak semasa naik versi, butang "Teruskan" tidak akan muncul.
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir V1");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();

  // Simpan melalui UI dan tunggu rekod boleh dibaca sebelum meninggalkan halaman.
  // Menu menyimpan dahulu, kemudian keluar.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  const readSlots = () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open("misikurir-db", 2);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        // Baris stor "saves" berbentuk { id, data } — data ialah SaveV1.
        const rows = await new Promise<{ id: string; data?: { version: number } }[]>((resolve, reject) => {
          const req = db.transaction("saves", "readonly").objectStore("saves").getAll();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        return rows.map((r) => ({ id: r.id, version: r.data?.version }));
      } finally {
        db.close();
      }
    });

  await expect.poll(async () => (await readSlots()).map((r) => r.version)).toEqual([1]);
  await page.reload();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible();

  const slot = await readSlots();
  expect(slot.length).toBeGreaterThan(0);
  expect(slot.map((r) => r.version)).toEqual([1]);
});
