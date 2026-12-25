import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

test("pesanan makanan: diambil di gerai pada waktu malam dan diserahkan di pintu rumah", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Malam");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  // Hantaran makanan dibuka pada Lv.3.
  await page.evaluate(() => window.__mks?.kurierLama(3));
  const tindakan = async (label: string) => {
    await expect.poll(async () => (await state(page))?.actionLabel).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };

  await page.evaluate(() => window.__mks?.goToTempat("gerai"));
  await tindakan("SINGGAH GERAI");
  const gerai = page.getByRole("region", { name: "Gerai Pak Mat" });
  await expect(gerai).toContainText("Pesanan dibuka 7 malam hingga 1 pagi.");
  await expect(gerai.getByRole("button", { name: "Ambil pesanan" })).toHaveCount(0);

  await page.evaluate(() => window.__mks?.setWorldMinutes(19 * 60 + 30));
  const ambil = gerai.getByRole("button", { name: "Ambil pesanan" });
  await expect(ambil).toBeInViewport({ ratio: 1 });
  expect((await ambil.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  const wang = (await state(page))?.money ?? 0;
  await ambil.click();
  await expect(gerai).toBeHidden();
  const s = await state(page);
  expect(s?.carry).toHaveLength(1);
  await expect(page.locator(".express-info")).toBeVisible();

  // Selepas 9 malam pesanan kekal; kad hujung hari tidak mengambilnya.
  await page.evaluate(() => window.__mks?.setWorldMinutes(21 * 60 + 5));
  await page.getByRole("dialog", { name: "Kerja hari 1 selesai" }).getByRole("button", { name: "Jalan-jalan" }).click();
  expect((await state(page))?.carry).toHaveLength(1);

  const zon = s?.cargo[0]?.target ?? "";
  await page.evaluate((id) => window.__mks?.goTo(id), zon);
  await tindakan("SERAH PARSEL");
  const serah = page.getByRole("dialog", { name: "Panel Serah Terima" });
  await expect(serah.getByRole("button", { name: "Penerima tiada" })).toHaveCount(0);
  await serah.getByRole("button", { name: "Ambil bukti" }).click();
  await serah.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect(serah).toBeHidden();
  await expect.poll(async () => (await state(page))?.money ?? 0).toBeGreaterThanOrEqual(wang + 9);
  expect(await state(page)).toMatchObject({ phase: "idle", cargo: [] });
});

test("pesanan dipilih dalam telefon: papan arah ke gerai, kemudian makanan diambil di kaunter", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Malam");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  // Hantaran makanan dibuka pada Lv.3.
  await page.evaluate(() => window.__mks?.kurierLama(3));
  // Pada telefon, notis naik level menyorokkan notis waktu sehingga ia tamat.
  await expect(page.locator('.notis[data-jenis="naik"]')).toHaveCount(0, { timeout: 20_000 });
  await page.evaluate(async () => {
    const { useGameStateStore } = await import("/src/store/gamestate.ts" as string);
    useGameStateStore.getState().updatePlayer(() => ({ successfulDeliveries: 1, totalDeliveries: 1 }));
    window.__mks?.setWorldMinutes(19 * 60 + 5);
  });
  await expect(page.getByText("Pesanan makanan dibuka")).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Telefon" }).tap();
  await page.getByRole("button", { name: "Pesanan", exact: true }).click();
  const app = page.getByRole("region", { name: "Pesanan makanan" });
  const terima = app.getByRole("button", { name: /^Terima: Gerai Pak Mat/ }).first();
  // Telefon naik sambil membesar; saiz butang diukur selepas ia berhenti.
  await app.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  for (const b of await app.getByRole("button").all()) {
    await b.scrollIntoViewIfNeeded();
    expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await terima.click();
  await expect(app).toBeHidden();
  await expect(page.locator(".nav-hud")).toContainText("Gerai Pak Mat");

  await page.evaluate(() => window.__mks?.goToTempat("gerai"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("SINGGAH GERAI");
  if (isMobile) await page.getByRole("button", { name: "SINGGAH GERAI", exact: true }).tap();
  else await page.keyboard.press("KeyE");
  const gerai = page.getByRole("region", { name: "Gerai Pak Mat" });
  await expect(gerai).toContainText("Pesanan anda sudah siap");
  await gerai.getByRole("button", { name: "Ambil pesanan" }).click();
  await expect.poll(async () => (await state(page))?.carry.length).toBe(1);
});
