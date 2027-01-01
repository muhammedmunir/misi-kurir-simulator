import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 823, height: 309 } });

for (const [id, title, action, count] of [
  ["minyak", "Isi minyak / Cas", /ISI MINYAK/, 4],
  ["stesen-cas-1", "Stesen cas", /CAS/, 2],
  ["stesen-tukar-1", "Stesen tukar bateri", /TUKAR/, 2],
] as const) {
  test(`${title} memaparkan semua butang tanpa tatal`, async ({ page, isMobile }) => {
    await page.goto(`/?touch=${Number(isMobile)}`);
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    await page.getByPlaceholder("Nama kurier...").fill("Amin");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    await page.waitForFunction(() => window.__mks?.renderInfo()?.calls);
    await page.evaluate(() => {
      window.__mks?.kurierLama(20);
      window.__mks?.setMoney(50000);
      window.__mks?.goTo("zone-pickup-1");
    });
    await page.waitForFunction(() => window.__mks?.state().nearbyZoneId === "zone-pickup-1");
    await page.evaluate((station) => {
      const api = window.__mks;
      if (!api) throw new Error("API ujian tiada");
      const model = station === "minyak" ? "hatchback-13" : "e-moto-pantas";
      api.beliKenderaan(model);
      api.gunaKenderaan(model);
      api.setActiveFuel(0.5);
      if (station === "minyak") api.parkAtPump();
      else api.parkAtCharger(station);
    }, id);
    await expect.poll(() => page.evaluate(() => window.__mks?.state().actionLabel)).toMatch(action);
    if (isMobile) await page.getByRole("button", { name: action }).first().tap();
    else await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: title });
    const buttons = panel.getByRole("button");
    await expect(buttons).toHaveCount(count);
    if (process.env.CAPTURE_G4) {
      await page.screenshot({ path: `.playwright-mcp/codex/${process.env.CAPTURE_G4}-${id}-823x309.png` });
    }
    const check = async () => {
      for (const button of await buttons.all()) await expect(button).toBeInViewport({ ratio: 1 });
      expect(await panel.evaluate((p) => p.scrollHeight - p.clientHeight)).toBe(0);
    };
    await check();
    if (id === "minyak") {
      await panel.getByRole("button", { name: /^Isi minyak ·/ }).click();
      // Semasa mengisi, panel menjadi jalur nipis dengan Tutup sahaja.
      await expect(buttons).toHaveCount(1);
      await check();
    }
  });
}
