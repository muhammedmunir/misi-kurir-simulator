import { expect, test } from "@playwright/test";

for (const [bahasa, butang] of [
  ["ms", "Pergi ke basikal"],
  ["en", "Go to bicycle"],
] as const)
  test(`satu tekanan membawa kurier ke basikal dan naik (${bahasa})`, async ({ page, isMobile }) => {
    test.setTimeout(180_000);
    if (!isMobile) await page.setViewportSize({ width: 640, height: 360 });
    await page.addInitScript((b) => {
      localStorage.setItem("mks.bahasa", b);
      localStorage.setItem("mks-tutorial", '{"selesai":true,"kekal":true,"petua":["tenaga"]}');
    }, bahasa);
    await page.goto(isMobile ? "/?touch=1" : "/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Permainan Baru|New Game/i }).click();
    await page.locator("input[placeholder]").first().fill("Ujian");
    await page.getByRole("button", { name: /Mula Misi|Start Mission/ }).click();
    await expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(0);
    await page.evaluate(() => {
      const { motor } = window.__mks!.state();
      window.__mks!.standAt(motor.x + 7, motor.z + 5, 2);
    });
    const pergi = page.getByRole("button", { name: butang });
    await expect(pergi).toBeVisible();
    if (isMobile) await pergi.tap();
    else await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => window.__mks!.state().onFoot), { timeout: 60_000 }).toBe(false);
    await expect(pergi).toHaveCount(0);
  });
