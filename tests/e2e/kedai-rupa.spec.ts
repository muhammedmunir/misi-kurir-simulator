import { type Page, expect, test } from "@playwright/test";

const pemain = (page: Page) =>
  page.evaluate(async () => {
    const { useGameStateStore } = await import("/src/store/gamestate.ts" as string);
    const { look, money, rupa } = useGameStateStore.getState().player;
    return { look, money, rupa } as { look: string; money: number; rupa?: { milik: string[]; set?: unknown[] } };
  });

test("kedai gunting dan butik: cuba percuma, bayar sekali, dan rupa kekal selepas muat semula", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Melur");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("html[data-dunia=siap] .app-root[data-bermain]")).toHaveCount(1, { timeout: 30_000 });
  await page.evaluate(() => {
    window.__mks?.setMoney(1000);
    window.__mks?.setWorldMinutes(660);
  });
  const masuk = async (jenis: "gunting" | "butik", label: string) => {
    await page.evaluate((j) => window.__mks?.goToTempat(j), jenis);
    await expect.poll(() => page.evaluate(() => window.__mks?.state().actionLabel), { timeout: 30_000 }).toBe(label);
    if (isMobile) await page.locator(".touch-btn--action").tap();
    else await page.keyboard.press("KeyE");
    await expect(page.locator(".panel-rupa")).toBeVisible();
  };
  const tutup = () => page.getByRole("button", { name: "Tutup", exact: true }).click();
  const pilih = (kumpulan: string, nama: RegExp) =>
    page.getByRole("radiogroup", { name: kumpulan, exact: true }).getByRole("radio", { name: nama }).check();

  await masuk("gunting", "MASUK KEDAI GUNTING");
  const mula = await pemain(page);
  await pilih("Gaya rambut", /^Jambul/);
  expect(await pemain(page), "mencuba tidak mengubah kurier atau wang").toEqual(mula);
  await tutup();
  expect(await pemain(page), "keluar tanpa bayar mengembalikan rupa asal").toEqual(mula);

  await masuk("gunting", "MASUK KEDAI GUNTING");
  await pilih("Gaya rambut", /^Jambul/);
  await page.getByRole("button", { name: "Beli dan pakai · RM70.00" }).click();
  await expect.poll(async () => (await pemain(page)).money).toBe(930);
  await tutup();

  await masuk("butik", "MASUK BUTIK");
  await pilih("Warna baju", /^Ungu/);
  await pilih("Corak", /^Batik/);
  await page.getByRole("button", { name: "Beli dan pakai · RM430.00" }).click();
  await expect.poll(async () => (await pemain(page)).money).toBe(500);
  await page
    .getByRole("button", { name: /Simpan/ })
    .first()
    .click();
  // Barang yang sudah dibayar boleh ditukar semula tanpa bayaran.
  await pilih("Corak", /^Polos/);
  await page.locator(".panel-rupa__bayar button").click();
  await expect.poll(async () => (await pemain(page)).look).toMatch(/^lelaki-biru-\d{5}30$/);
  await pilih("Corak", /^Batik/);
  await page.locator(".panel-rupa__bayar button").click();
  await tutup();
  const akhir = await pemain(page);
  expect(akhir.money).toBe(500);
  expect(akhir.look).toMatch(/^lelaki-biru-\d{7}$/);

  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click({ timeout: 60_000 });
  await expect(page.locator(".app-root[data-bermain]")).toHaveCount(1, { timeout: 30_000 });
  const semula = await pemain(page);
  expect(semula.look).toBe(akhir.look);
  expect(semula.rupa).toEqual(akhir.rupa);
});
