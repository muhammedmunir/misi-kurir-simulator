/**
 * E2E Pelan 043 — lori, palet dan kawasan industri timur.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Id katalog lori: `lori-kargo`. Kilang: `zone-industri-1` (dan seterusnya).
 * API dev sedia ada: `setMoney`, `addXP`, `beliKenderaan`, `gunaKenderaan`, `goTo`, `goToMotor`,
 * `prepareVehicleRoute`, `clearLane`, `playerCarInfo`, `renderInfo`, `state`.
 * API dev baharu (dev sahaja, `import.meta.env.DEV`):
 * - `preparePallets(zoneId: string, count: number): void` — lori-kargo dimiliki dan aktif
 *   (beli dan naikkan tahap jika perlu); `count` palet ke `zoneId` dijana, diimbas, dimuat
 *   dan dibawa keluar melalui fungsi gudang sebenar; lori diparkir di dok `zoneId`; pemain
 *   berdiri di sebelah pintu pemandu, berjalan kaki.
 */
import { type Page, expect, test } from "@playwright/test";

type CarInfo = { visibleWheels: number; bodyTextured: boolean; bodyMaterials: number } | null;
type Extra = {
  playerCarInfo(): CarInfo;
  preparePallets(zoneId: string, count: number): void;
};
const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const LORI = "lori-kargo";
const FACTORY = "zone-industri-1";

async function start(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Lori");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
}

test("bajet draw call di kilang industri (desktop ≤ 110, Pixel 7 ≤ 80)", async ({ page, isMobile }) => {
  await start(page, isMobile);
  await page.evaluate((id) => window.__mks?.goTo(id), FACTORY);
  await expect.poll(async () => (await state(page))?.nearbyZoneId, { timeout: 20_000 }).toBe(FACTORY);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => window.__mks?.renderInfo());
  expect(info?.calls ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(isMobile ? 80 : 110);
  expect(info?.triangles ?? 0).toBeGreaterThan(2500);
});

test.describe("desktop", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, "papan kekunci: desktop sahaja");
    await start(page, false);
  });

  test("lori bersyarat tahap; selepas cukup tahap: beli, guna, meja gudang senarai palet", async ({ page }) => {
    await page.evaluate(() => {
      window.__mks?.setMoney(200000);
      window.__mks?.goTo("zone-pickup-1");
    });
    await expect.poll(async () => (await state(page))?.nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
    const refused = await page.evaluate((id) => {
      try {
        window.__mks?.beliKenderaan(id);
        return "dibeli";
      } catch (e) {
        return (e as Error).message;
      }
    }, LORI);
    expect(refused).toMatch(/^Perlu Lv\.\d+$/);
    await page.evaluate((id) => {
      window.__mks?.addXP(50000);
      window.__mks?.beliKenderaan(id);
      window.__mks?.gunaKenderaan(id);
    }, LORI);
    await expect.poll(async () => (await state(page))?.activeVehicleId, { timeout: 15_000 }).toBe(LORI);
    await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
    await expect(panel).toBeVisible({ timeout: 15_000 });
    await expect(panel.getByText(/palet/i).first()).toBeVisible();
    expect(await panel.getByText(/palet/i).count()).toBeGreaterThanOrEqual(4);
  });

  test("lori pemain: masuk, empat roda kelihatan, badan bertekstur, boleh bergerak", async ({ page }) => {
    await page.evaluate((id) => {
      window.__mks?.setMoney(200000);
      window.__mks?.addXP(50000);
      window.__mks?.goTo("zone-pickup-1");
      window.__mks?.beliKenderaan(id);
      window.__mks?.gunaKenderaan(id);
      window.__mks?.prepareVehicleRoute("jalan");
      window.__mks?.goToMotor();
    }, LORI);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await state(page))?.onFoot, { timeout: 30_000 }).toBe(false);
    const info = await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.playerCarInfo());
    expect(info?.visibleWheels).toBe(4);
    expect(info?.bodyTextured).toBe(true);
    await page.evaluate(() => window.__mks?.clearLane());
    await page.keyboard.down("KeyW");
    try {
      await expect.poll(async () => (await state(page))?.motorSpeed ?? 0, { timeout: 60_000 }).toBeGreaterThan(4);
    } finally {
      await page.keyboard.up("KeyW");
    }
  });

  test("di dok kilang: masuk lori, PUNGGAH PALET, wang bertambah, palet dihantar", async ({ page }) => {
    await page.evaluate(
      ([zone, n]) => (window as unknown as { __mks: Extra }).__mks.preparePallets(zone as string, n as number),
      [FACTORY, 3],
    );
    const before = await state(page);
    expect(before?.activeVehicleId).toBe(LORI);
    expect(before?.onFoot).toBe(true);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await state(page))?.onFoot, { timeout: 30_000 }).toBe(false);
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe("PUNGGAH PALET");
    await page.keyboard.press("KeyE");
    await expect
      .poll(async () => (await state(page))?.money ?? 0, { timeout: 15_000 })
      .toBeGreaterThan(before?.money ?? 0);
    const after = await state(page);
    expect(after?.cargo.filter((p) => p.status === "out_for_delivery")).toHaveLength(0);
    expect(after?.cargo.filter((p) => p.status === "delivered").length).toBeGreaterThanOrEqual(3);
  });
});
