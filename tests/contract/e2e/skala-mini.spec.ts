/**
 * E2E Pelan 041d — watak Mini bersaiz dunia dan kakinya benar-benar di atas pedal basikal Mini.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Kontrak unit `src/__contract__/041d-skala-dunia.test.ts` menguji angka konfigurasi. Spec ini
 * mengukur babak sebenar: tinggi kurier yang dipaparkan, dan jarak tapak kaki ke pedal sepanjang
 * kayuhan (basikal Mini yang lebih besar tidak boleh menyebabkan kaki tergantung).
 *
 * API dev baharu (src/dev/test-api.ts sahaja, di bawah import.meta.env.DEV):
 * - `pedalGap(): { left: number; right: number; crank: number } | null`
 *   — `left`/`right`: jarak dunia (m) dari tulang kaki kurier (Mini: `kasut-1` / `kasut--1`) ke titik
 *   pedal basikal sebelah yang sama, pada frame semasa; `crank`: sudut engkol semasa (rad).
 *   `null` jika kurier tidak menunggang basikal.
 */
import { type Page, expect, test } from "@playwright/test";

type Rig = { name: string; hip: number; top: number; riding: boolean };
type Gap = { left: number; right: number; crank: number } | null;
type Extra = { rigProportions(): Rig[]; pedalGap(): Gap };
const extra = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.pedalGap());
const state = (page: Page) => page.evaluate(() => window.__mks?.state());

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, "papan kekunci: desktop sahaja (ukuran skala sama pada kedua-dua profil)");
  await page.goto("/?watak=mini&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Skala");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
});

test("kurier Mini berjalan kaki setinggi 1.35–1.55 m dalam babak", async ({ page }) => {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.rigProportions().length), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0);
  const rigs = await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.rigProportions());
  const courier = rigs.find((r) => r.name === "courier" && !r.riding);
  expect(courier).toBeDefined();
  expect(courier?.top, `tinggi kurier ${courier?.top.toFixed(2)} m`).toBeGreaterThanOrEqual(1.35);
  expect(courier?.top, `tinggi kurier ${courier?.top.toFixed(2)} m`).toBeLessThanOrEqual(1.55);
});

test("basikal Mini: tapak kaki kekal di pedal (≤ 0.06 m) sepanjang kayuhan", async ({ page }) => {
  await page.evaluate(() => {
    window.__mks?.prepareVehicleRoute("jalan");
    window.__mks?.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.onFoot, { timeout: 30_000 }).toBe(false);
  await page.evaluate(() => window.__mks?.finishMotorTransition());
  await expect.poll(() => extra(page), { timeout: 15_000 }).not.toBeNull();

  await page.evaluate(() => window.__mks?.clearLane());
  await page.keyboard.down("KeyW");
  const cranks: number[] = [];
  try {
    await expect.poll(async () => (await state(page))?.motorSpeed ?? 0, { timeout: 30_000 }).toBeGreaterThan(2);
    for (let i = 0; i < 20; i++) {
      const gap = await extra(page);
      expect(gap).not.toBeNull();
      if (!gap) break;
      cranks.push(gap.crank);
      expect(gap.left, `kaki kiri ${gap.left.toFixed(3)} m dari pedal`).toBeLessThanOrEqual(0.06);
      expect(gap.right, `kaki kanan ${gap.right.toFixed(3)} m dari pedal`).toBeLessThanOrEqual(0.06);
      await page.waitForTimeout(250);
    }
  } finally {
    await page.keyboard.up("KeyW");
  }
  // Engkol benar-benar berputar semasa sampel (bukan satu pose beku).
  expect(new Set(cranks.map((c) => c.toFixed(2))).size).toBeGreaterThan(3);
});
