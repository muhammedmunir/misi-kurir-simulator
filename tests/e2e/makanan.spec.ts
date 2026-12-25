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
