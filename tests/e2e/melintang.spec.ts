import { expect, test } from "@playwright/test";

test("telefon menegak diminta berpusing, dan jam berhenti sehingga skrin melintang", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Hanya telefon diwajibkan melintang.");
  const lintang = page.viewportSize() ?? { width: 863, height: 360 };
  await page.setViewportSize({ width: 412, height: 839 });
  // Permainan tidak meminta skrin penuh daripada pelayar automatik; di sini ia diuji seperti telefon biasa.
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/?touch=1");
  // Menu dan nama boleh diisi secara menegak kerana papan kekunci mengambil separuh skrin melintang.
  const pusing = page.getByRole("alert").filter({ hasText: "Pusingkan telefon" });
  await expect(page.getByRole("button", { name: /Permainan Baru/ })).toBeVisible();
  await expect(pusing).toBeHidden();
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Tegak");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(pusing).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const jam = () => page.evaluate(() => (window.__mks?.store?.getState() as { worldMinutes: number }).worldMinutes);
  const mula = await jam();
  await page.waitForTimeout(2500);
  expect(await jam()).toBe(mula);
  if (process.env.GAMBAR_TUTORIAL) await page.screenshot({ path: `${process.env.GAMBAR_TUTORIAL}/pusing.png` });

  // Tetingkap skrin penuh tidak boleh diubah saiz oleh Playwright.
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize(lintang);
  await expect(pusing).toBeHidden();
  await expect.poll(jam).toBeGreaterThan(mula);
});
