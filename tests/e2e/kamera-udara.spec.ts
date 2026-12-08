import { expect, test } from "@playwright/test";

// Headless Chromium di mesin ini render ~4 FPS; kamera ditulis setiap frame
// simulasi. Beri ruang yang cukup untuk beberapa frame.
test.describe.configure({ timeout: 120_000 });

/**
 * Pelan 041b tangkapan — override kamera dev (`aerialCamera`).
 *
 * `CameraFollow` menulis kamera setiap frame, jadi kamera tidak boleh dipindah
 * dari luar. Override dev membolehkan tangkapan udara (simpang dari atas) tanpa
 * mengubah laluan produksi: override kosong = kamera ikut pemain seperti biasa.
 *
 * Spec ini mengesahkan pada pelayan sebenar bahawa kamera kekal di kedudukan
 * udara walaupun beberapa frame simulasi berlalu, dan dipulangkan selepasnya —
 * ia juga pengguna ber-commit bagi API dev `aerialCamera()`.
 */
test("override kamera udara: kamera kekal di kedudukan udara, lalu dipulangkan", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?touch=0", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);

  // Kedudukan kamera paras-mata (ikut pemain) sebagai titik mula.
  const before = await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    return mks.cameraSamples().at(-1) ?? null;
  });
  expect(before).not.toBeNull();

  // Baca sampel kamera terakhir (cy = tinggi kamera) dalam halaman.
  const readCamY = () =>
    page.evaluate(() => {
      const mks = window.__mks;
      if (!mks) throw new Error("window.__mks tidak tersedia");
      return mks.cameraSamples().at(-1)?.cy ?? null;
    });

  // Aktifkan override udara: kamera sepatutnya kekal di (0, 90, 26).
  await page.evaluate(() => window.__mks?.aerialCamera(true));
  await expect
    .poll(
      async () => {
        const cy = await readCamY();
        return cy !== null && Math.abs(cy - 90) < 0.5;
      },
      { timeout: 30_000 },
    )
    .toBe(true);

  // Matikan override: kamera kembali mengikut pemain (bukan lagi di 90 m).
  await page.evaluate(() => window.__mks?.aerialCamera(false));
  await expect
    .poll(
      async () => {
        const cy = await readCamY();
        return cy !== null && Math.abs(cy - 90) > 5;
      },
      { timeout: 30_000 },
    )
    .toBe(true);

  expect(errors).toEqual([]);
});
