/**
 * E2E Pelan 042 — van boleh dibeli, dipandu dan membuka kerja pukal di gudang.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Id katalog van: `van-kargo` (ditetapkan pelan 042). API dev sedia ada sahaja:
 * `beliKenderaan`, `gunaKenderaan`, `goTo`, `prepareVehicleRoute`, `goToMotor`, `playerCarInfo`.
 */
import { type Page, expect, test } from "@playwright/test";

type CarInfo = { visibleWheels: number; bodyTextured: boolean; bodyMaterials: number } | null;
type Extra = { playerCarInfo(): CarInfo };
const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const VAN = "van-kargo";

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, "papan kekunci: desktop sahaja");
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Van");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(40000);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect.poll(async () => (await state(page))?.nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.evaluate((id) => {
    window.__mks?.beliKenderaan(id);
    window.__mks?.gunaKenderaan(id);
  }, VAN);
  await expect.poll(async () => (await state(page))?.activeVehicleId, { timeout: 15_000 }).toBe(VAN);
});

test("meja gudang dengan van: senarai kotak pukal dipaparkan", async ({ page }) => {
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel).toBeVisible({ timeout: 15_000 });
  await expect(panel.getByText(/pukal/i).first()).toBeVisible();
  expect(await panel.getByText(/pukal/i).count()).toBeGreaterThanOrEqual(3);
});

test("van pemain: masuk, empat roda kelihatan, badan bertekstur, boleh bergerak", async ({ page }) => {
  await page.evaluate(() => {
    window.__mks?.prepareVehicleRoute("jalan");
    window.__mks?.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.onFoot, { timeout: 30_000 }).toBe(false);
  const info = await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.playerCarInfo());
  expect(info?.visibleWheels).toBe(4);
  expect(info?.bodyTextured).toBe(true);
  await page.evaluate(() => window.__mks?.clearLane());
  await page.keyboard.down("KeyW");
  try {
    await expect.poll(async () => (await state(page))?.motorSpeed ?? 0, { timeout: 60_000 }).toBeGreaterThan(5);
  } finally {
    await page.keyboard.up("KeyW");
  }
});
