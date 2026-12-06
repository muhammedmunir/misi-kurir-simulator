import { expect, test } from "@playwright/test";

for (const [width, height] of [[320, 568], [360, 640], [640, 360]] as const) {
  test(`HUD sentuh ${width}×${height}: kawalan tidak menutup panel arahan`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "pixel-7", "Susun atur kawalan sentuh diuji pada profil Pixel 7.");
    await page.setViewportSize({ width, height });
    await page.goto("/?touch=1", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    await expect(page.locator("canvas[data-engine]")).toBeVisible();

    const brake = page.getByRole("button", { name: "BREK", exact: true });
    const action = page.locator(".touch-btn--action");
    const stick = page.locator(".touch-stick");
    const instructions = page.getByText("Berjalan", { exact: true }).locator("../..");

    async function checkLayout(state: string) {
      for (const [name, control] of [["BREK", brake], ["tindakan", action], ["joystick", stick]] as const) {
        await expect(control).toBeVisible();
        const [target, panel] = await Promise.all([
          control.evaluate((element) => element.getBoundingClientRect().toJSON()),
          instructions.evaluate((element) => element.getBoundingClientRect().toJSON()),
        ]);
        const label = `${state}: ${name} ${JSON.stringify(target)} / panel ${JSON.stringify(panel)}`;
        expect.soft(target.width, label).toBeGreaterThanOrEqual(44);
        expect.soft(target.height, label).toBeGreaterThanOrEqual(44);
        expect.soft(target.left, label).toBeGreaterThanOrEqual(0);
        expect.soft(target.top, label).toBeGreaterThanOrEqual(0);
        expect.soft(target.right, label).toBeLessThanOrEqual(width);
        expect.soft(target.bottom, label).toBeLessThanOrEqual(height);
        expect.soft(
          target.right <= panel.left || target.left >= panel.right || target.bottom <= panel.top || target.top >= panel.bottom,
          label,
        ).toBe(true);
      }
    }

    await checkLayout("berjalan");
    if (process.env.MKS_CAPTURE_HUD === "1" && testInfo.errors.length === 0) {
      await page.screenshot({ path: `.playwright-mcp/plan-030/hud-${width}x${height}.png`, scale: "css" });
    }
  });
}
