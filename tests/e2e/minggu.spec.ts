import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function mula(page: Page, isMobile: boolean, acara: string) {
  const ralat: string[] = [];
  page.on("pageerror", (e) => ralat.push(e.message));
  page.on("console", (m) => m.type() === "error" && /shader|webgl|program/i.test(m.text()) && ralat.push(m.text()));
  await page.goto(`/?acara=${acara}&touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Minggu");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const tindakan = async (label: string) => {
    await expect.poll(async () => (await state(page))?.actionLabel).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };
  const bukaAcara = async () => {
    const butang = page.getByRole("button", { name: "Acara", exact: true });
    if (isMobile && !(await butang.isVisible())) await page.getByRole("button", { name: "Telefon" }).tap();
    await butang.click();
  };
  return { ralat, tindakan, bukaAcara };
}

test("Jualan Mega: diumumkan sekali, menambah parsel, dan bonusnya dibayar", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  const { bukaAcara } = await mula(page, isMobile, "jualan");
  await page.getByRole("button", { name: "Lihat acara Jualan Mega" }).click({ timeout: 30_000 });
  const panel = page.getByRole("region", { name: "Jualan Mega" }).first();
  await expect(panel).toContainText("0 hantaran");
  await expect(panel).toContainText("Hujung minggu depan:");
  await panel.getByRole("button", { name: "Tutup" }).click();
  await expect(panel).toBeHidden();

  const wang = (await state(page))?.money ?? 0;
  await page.evaluate(async (fail) => {
    const { useGameStateStore } = await import(/* @vite-ignore */ fail);
    useGameStateStore.getState().catatMinggu(5);
  }, "/src/store/gamestate.ts");
  await expect(page.getByText(/Jualan Mega: \+RM20/)).toBeVisible();
  expect((await state(page))?.money).toBe(wang + 20);
  await bukaAcara();
  await expect(panel).toContainText("5 hantaran");
  await expect(panel.locator("[data-siap]")).toHaveCount(1);
});

test("Gotong-royong tanpa pelayan: sumbangan disimpan dan pemain diberitahu", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  const { bukaAcara } = await mula(page, isMobile, "gotong");
  await bukaAcara();
  const panel = page.getByRole("region", { name: "Gotong-royong" }).first();
  await expect(panel).toContainText("Sumbangan anda: 0");
  await expect(panel).toContainText("Sumbangan anda disimpan");
});

test("Pasar Malam: gerai di Dataran memberi pesanan makanan dari 5 petang", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  const { ralat, tindakan, bukaAcara } = await mula(page, isMobile, "pasar");
  await page.evaluate(() => window.__mks?.setWorldMinutes(17 * 60 + 10));
  await bukaAcara();
  const acara = page.getByRole("region", { name: "Pasar Malam" }).first();
  const tunjuk = acara.getByRole("button", { name: "Tunjuk jalan ke Pasar Malam" });
  await acara.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await tunjuk.scrollIntoViewIfNeeded();
  expect((await tunjuk.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await tunjuk.click();
  await expect(page.locator(".nav-hud")).toContainText("Pasar Malam");
  await page.evaluate(() => window.__mks?.standAt(-20, 32.6, Math.PI));
  await tindakan("SINGGAH GERAI");
  const gerai = page.getByRole("region", { name: "Pasar Malam" });
  await gerai.getByRole("button", { name: "Ambil pesanan" }).click();
  await expect(gerai).toBeHidden();
  expect((await state(page))?.cargo).toHaveLength(1);
  expect(ralat).toEqual([]);
});

test("semasa musim, notis hujung minggu membuka acaranya sendiri dan butang Acara membuka kedua-duanya", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const { bukaAcara } = await mula(page, isMobile, "gotong&musim=krismas");
  await page.getByRole("button", { name: "Lihat acara Gotong-royong" }).click({ timeout: 60_000 });
  const musim = page.getByRole("region", { name: "Hadiah Krismas" });
  const minggu = page.getByRole("region", { name: "Gotong-royong" }).first();
  await expect(minggu).toContainText("Sumbangan anda: 0");
  await expect(musim).toHaveCount(0);
  await minggu.getByRole("button", { name: "Tutup" }).click();
  await expect(minggu).toBeHidden();
  await bukaAcara();
  await expect(musim).toContainText("0 daripada 9 lampu menyala");
  await expect(musim).toContainText("Sumbangan anda: 0");
});
