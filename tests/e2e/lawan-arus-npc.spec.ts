import { expect, test } from "@playwright/test";

// Headless Chromium di mesin ini render ~4 FPS; kemas kini trafik berlaku
// setiap frame simulasi. Beri ruang yang cukup untuk beberapa frame.
test.describe.configure({ timeout: 120_000 });

/**
 * Pelan 041b A — trafik NPC tidak mengundur, diukur pada pelayan sebenar.
 *
 * Kontrak `src/__contract__/041b-kemasan.test.ts` sudah menguji logik
 * `updateNPCTraffic` secara unit. Spec ini melengkapinya dengan bukti hujung ke
 * hujung pada pelayan: pemain berdiri dalam lorong yang sama dengan sebuah
 * kereta paksi-z arah -1 (melawan pemain yang menghadap +z), dan kedudukan
 * kereta diukur sebelum/selepas beberapa frame simulasi. Kereta mesti maju ke
 * -z (drift negatif) atau berhenti tepat pada garisan FOLLOW_GAP — tidak
 * sekali-kali mengundur (drift positif).
 *
 * Spec ini juga pengguna ber-commit bagi API dev `npcTraffic()` dan `standAt()`
 * (Pelan 041b kemasan, maklum balas perancang §3).
 */
test("kereta NPC lawan arus tidak mengundur: drift z ≤ 0 selepas beberapa frame", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?touch=0", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);

  // Pilih kereta paksi-z arah -1 yang paling jauh di belakang pemain (z besar)
  // supaya ada ruang bergerak 3 s tanpa bergantung pada penjanaan rawak, lalu
  // pindahkan pemain ke lorong sama, 20 m di hadapan kereta (kereta di belakang).
  const before = await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    const cars = mks.npcTraffic().filter((v) => v.axis === "z" && v.dir === -1);
    if (!cars.length) return null;
    cars.sort((a, b) => b.z - a.z);
    const c = cars[0];
    mks.standAt(c.x, c.z - 20, 0);
    return { id: c.id, x: c.x, z0: c.z, t0: mks.cameraSamples().at(-1)?.t ?? 0 };
  });
  test.skip(before === null, "tiada kereta paksi-z arah -1 pada boot — ukuran tidak boleh dibuat");

  // Tunggu sehingga kamera sampel bertambah (frame simulasi benar-benar berjalan),
  // kemudian baca semula kedudukan kereta. Ini mengelak bergantung pada masa nyata
  // pada mesin perlahan.
  await expect
    .poll(
      () =>
        page.evaluate(
          ({ id, t0 }) => {
            const mks = window.__mks;
            if (!mks) throw new Error("window.__mks tidak tersedia");
            const last = mks.cameraSamples().at(-1);
            const car = mks.npcTraffic().find((v) => v.id === id);
            return last && car && last.t > t0 ? { z: car.z, t: last.t } : null;
          },
          { id: before!.id, t0: before!.t0 },
        ),
      { timeout: 30_000 },
    )
    .not.toBeNull();

  const after = await page.evaluate((id) => window.__mks?.npcTraffic().find((v) => v.id === id) ?? null, before!.id);
  expect(after).not.toBeNull();
  const drift = after!.z - before!.z0;
  // Kereta maju ke -z (drift negatif) atau berhenti pada garisan FOLLOW_GAP
  // (drift hampir 0). Drift positif = mengundur = pelanggaran 041b A.
  expect(drift).toBeLessThanOrEqual(0.001);
  expect(errors).toEqual([]);
});
