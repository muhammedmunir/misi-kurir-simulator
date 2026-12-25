/**
 * E2E Pelan 041c — kereta pemain kelihatan seperti kereta, dan kamera tidak tertinggal semasa laju.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master 436f534):
 * - `PlayerCar.tsx` menggabungkan badan GLB Car Kit tanpa tekstur dan mewarnakan semuanya amber
 *   (tingkap, lampu, bampar hilang), manakala nod roda dirujuk tetapi tidak pernah dipaparkan.
 * - Tangkapan 041b `mini-kereta-jalan.png`: pada 73 km/j kereta ~40 m di hadapan kamera.
 *
 * API dev baharu (src/dev/test-api.ts sahaja, di bawah import.meta.env.DEV):
 * - `playerCarInfo(): { visibleWheels: number; bodyTextured: boolean; bodyMaterials: number } | null`
 *   — `visibleWheels`: mesh roda kereta pemain yang `visible` dalam babak (rantai induk turut visible);
 *   `bodyTextured`: badan memakai `map` atlas Car Kit asal (warna tingkap/lampu daripada tekstur);
 *   `bodyMaterials`: bilangan bahan unik pada mesh badan. `null` jika kereta tiada dalam babak.
 * - `cameraInfo(): { x: number; y: number; z: number }` — kedudukan dunia kamera aktif.
 */
import { type Page, expect, test } from "@playwright/test";

type CarInfo = { visibleWheels: number; bodyTextured: boolean; bodyMaterials: number } | null;
type Extra = { playerCarInfo(): CarInfo; cameraInfo(): { x: number; y: number; z: number } };
const state = (page: Page) => page.evaluate(() => window.__mks?.state());

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, "papan kekunci: desktop sahaja (ukuran visual sama pada kedua-dua profil)");
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kereta");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect.poll(async () => (await state(page))?.nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.evaluate(() => {
    window.__mks?.beliKenderaan("hatchback-13");
    window.__mks?.gunaKenderaan("hatchback-13");
    window.__mks?.prepareVehicleRoute("jalan");
    window.__mks?.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.onFoot, { timeout: 30_000 }).toBe(false);
});

test("kereta pemain: empat roda kelihatan dan badan bertekstur Car Kit (bukan satu warna rata)", async ({ page }) => {
  const info = await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.playerCarInfo());
  expect(info).not.toBeNull();
  expect(info?.visibleWheels).toBe(4);
  expect(info?.bodyTextured).toBe(true);
});

test("kamera kekal dekat kereta semasa laju (≤ 16 m dari kereta pada ≥ 15 m/s)", async ({ page }) => {
  await page.evaluate(() => window.__mks?.clearLane());
  await page.keyboard.down("KeyW");
  try {
    await expect.poll(async () => (await state(page))?.motorSpeed ?? 0, { timeout: 60_000 }).toBeGreaterThanOrEqual(15);
    for (let i = 0; i < 5; i++) {
      const car = (await state(page))?.motor ?? { x: Number.NaN, z: Number.NaN };
      const cam = await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.cameraInfo());
      const d = Math.hypot(cam.x - car.x, cam.z - car.z);
      expect(d, `jarak kamera-kereta ${d.toFixed(1)} m`).toBeLessThanOrEqual(16);
      await page.waitForTimeout(300);
    }
  } finally {
    await page.keyboard.up("KeyW");
  }
});
