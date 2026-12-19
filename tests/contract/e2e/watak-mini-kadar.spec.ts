/**
 * E2E Pelan 041b — watak Mini Characters mengekalkan kadar badan asal Kenney.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * GLB asal `character-worker.glb`: sendi pinggul (tulang leg-*) pada y 0.176, mercu topi 0.824 →
 * nisbah pinggul / tinggi ≈ 0.21. Pakej 038 meregangkan kaki kepada 0.40 / 0.824 ≈ 0.49 (kaki panjang,
 * badan pendek). Kontrak ini mengukur rangka sebenar dalam babak melalui `__mks.rigProportions()`
 * (API dev sahaja), bukan sumber.
 */
import { expect, test } from "@playwright/test";

type Rig = { name: string; hip: number; top: number; riding: boolean };
type Mks = { rigProportions(): Rig[] };

test("Mini: nisbah pinggul / tinggi kekal seperti GLB asal untuk kurier dan penerima", async ({ page }) => {
  await page.goto("/?watak=mini");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kadar");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __mks?: Mks }).__mks?.rigProportions().length ?? 0), {
      timeout: 60_000,
    })
    .toBeGreaterThan(0);
  const rigs = await page.evaluate(() => (window as unknown as { __mks: Mks }).__mks.rigProportions());
  // Kurier berjalan kaki mesti ada; penerima turut diukur jika sudah dipaparkan.
  expect(rigs.some((r) => r.name === "courier" && !r.riding)).toBe(true);
  for (const r of rigs) {
    // hip dan top diukur dari tapak kaki (m, ruang dunia, sebelum skala watak dibezakan).
    expect(r.top, `${r.name}: tinggi`).toBeGreaterThan(0);
    const ratio = r.hip / r.top;
    expect(ratio, `${r.name}: nisbah pinggul/tinggi ${ratio.toFixed(3)}`).toBeGreaterThanOrEqual(0.17);
    expect(ratio, `${r.name}: nisbah pinggul/tinggi ${ratio.toFixed(3)}`).toBeLessThanOrEqual(0.27);
  }
});
