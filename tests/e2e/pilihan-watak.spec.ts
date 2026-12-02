import { expect, test } from "@playwright/test";

for (const set of ["asal", "kenney", "quaternius"] as const) {
  test(`watak ${set}: model dimuat dan alamat dalam bajet render`, async ({ page, isMobile }) => {
    const directory = { asal: "mixamo", kenney: "characters", quaternius: "quaternius" }[set];
    const file = set === "kenney" ? "character-worker.glb" : "courier.glb";
    const model = page.waitForResponse((r) => r.url().endsWith(`/models/${directory}/${file}`));
    await page.goto(`/?touch=${isMobile ? 1 : 0}&watak=${set}`);
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    await page.getByPlaceholder("Nama kurir...").fill("Kurir Ujian");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    expect((await model).ok()).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0)).toBeGreaterThan(0);
    await page.evaluate(() => window.__mks?.goTo("zone-delivery-1"));
    await expect.poll(() => page.evaluate(() => window.__mks?.state().nearbyZoneId)).toBe("zone-delivery-1");
    const info = await page.evaluate(() => window.__mks?.renderInfo());
    console.log(`[alamat ${isMobile ? "pixel-7" : "desktop-chrome"} ${set}] ${JSON.stringify(info)}`);
    expect(info?.calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
    expect(info?.triangles).toBeGreaterThan(2500);
  });
}
