/**
 * E2E Pelan 044 — stesen cas, stesen tukar bateri dan cas perlahan di gudang.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Id stesen: `stesen-cas-1`, `stesen-cas-2`, `stesen-tukar-1`. E-moto ujian: `e-moto-pantas`.
 * API dev sedia ada: `setMoney`, `beliKenderaan`, `gunaKenderaan`, `goTo`, `setActiveFuel`, `parkAtPump`,
 * `renderInfo`, `state`.
 * API dev baharu (dev sahaja, `import.meta.env.DEV`):
 * - `parkAtCharger(id: string): void` — kenderaan aktif diparkir di pusat lot stesen `id`, laju 0;
 *   pemain berjalan kaki 1 m di belakang kenderaan (seperti `parkAtPump`).
 *
 * UI yang dituntut:
 * - panel stesen cas: `region` bernama "Stesen cas"; butang "Mula cas" dan "Berhenti"; menutup panel menghentikan cas;
 * - panel stesen tukar: `region` bernama "Stesen tukar bateri"; butang bermula "Tukar bateri";
 * - gudang (tab Bengkel): butang bermula "Cas bateri" memulakan cas perlahan, bukan serta-merta.
 */
import { type Page, expect, test } from "@playwright/test";

type Extra = { parkAtCharger(id: string): void };
const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const fuel = async (page: Page) => (await state(page))?.vehicle?.fuel ?? Number.NaN;
const EMOTO = "e-moto-pantas";
const STATIONS = ["stesen-cas-1", "stesen-cas-2", "stesen-tukar-1"] as const;

async function start(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Cas");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(5000);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect.poll(async () => (await state(page))?.nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.evaluate((id) => {
    window.__mks?.beliKenderaan(id);
    window.__mks?.gunaKenderaan(id);
  }, EMOTO);
  await expect.poll(async () => (await state(page))?.activeVehicleId, { timeout: 15_000 }).toBe(EMOTO);
}

const park = (page: Page, id: string) =>
  page.evaluate((s) => (window as unknown as { __mks: Extra }).__mks.parkAtCharger(s), id);

for (const id of STATIONS) {
  test(`bajet draw call di ${id} (desktop ≤ 110, Pixel 7 ≤ 80)`, async ({ page, isMobile }) => {
    await start(page, isMobile);
    await park(page, id);
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => window.__mks?.renderInfo());
    expect(info?.calls ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(isMobile ? 80 : 110);
    expect(info?.triangles ?? 0).toBeGreaterThan(2500);
  });
}

test.describe("desktop", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, "papan kekunci: desktop sahaja");
    await start(page, false);
  });

  test("stesen cas: CAS BATERI, cas mengambil masa, wang ditolak, Berhenti menghentikan cas", async ({ page }) => {
    await page.evaluate(() => window.__mks?.setActiveFuel(0));
    await park(page, "stesen-cas-1");
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe("CAS BATERI");
    const before = await state(page);
    await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: "Stesen cas" });
    await expect(panel).toBeVisible({ timeout: 10_000 });
    await panel.getByRole("button", { name: "Mula cas" }).click();
    await expect.poll(() => fuel(page), { timeout: 10_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(2000);
    const mid = await state(page);
    expect(mid?.vehicle?.fuel ?? 0).toBeGreaterThan(0);
    expect(mid?.vehicle?.fuel ?? Number.POSITIVE_INFINITY).toBeLessThan(mid?.vehicle?.fuelCapacity ?? 0);
    expect(mid?.money ?? Number.POSITIVE_INFINITY).toBeLessThan(before?.money ?? 0);
    await panel.getByRole("button", { name: "Berhenti" }).click();
    const stopped = await fuel(page);
    await page.waitForTimeout(1500);
    expect(await fuel(page)).toBeCloseTo(stopped, 3);
  });

  test("menutup panel stesen cas menghentikan cas", async ({ page }) => {
    await page.evaluate(() => window.__mks?.setActiveFuel(0));
    await park(page, "stesen-cas-2");
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe("CAS BATERI");
    await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: "Stesen cas" });
    await panel.getByRole("button", { name: "Mula cas" }).click();
    await expect.poll(() => fuel(page), { timeout: 10_000 }).toBeGreaterThan(0);
    await panel.getByRole("button", { name: "Tutup" }).click();
    await expect(panel).toBeHidden();
    const closed = await fuel(page);
    await page.waitForTimeout(1500);
    expect(await fuel(page)).toBeCloseTo(closed, 3);
  });

  test("stesen tukar: TUKAR BATERI, penuh serta-merta, lebih mahal daripada cas", async ({ page }) => {
    await page.evaluate(() => window.__mks?.setActiveFuel(1));
    await park(page, "stesen-tukar-1");
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe("TUKAR BATERI");
    const before = await state(page);
    const capacity = before?.vehicle?.fuelCapacity ?? 0;
    await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: "Stesen tukar bateri" });
    await expect(panel).toBeVisible({ timeout: 10_000 });
    await panel.getByRole("button", { name: /^Tukar bateri/ }).click();
    await expect.poll(() => fuel(page), { timeout: 3_000 }).toBe(capacity);
    const after = await state(page);
    const paid = (before?.money ?? 0) - (after?.money ?? 0);
    expect(paid).toBeGreaterThanOrEqual((capacity - 1) * 1.5 - 0.01);
  });

  test("pam minyak tidak mengecas e-moto", async ({ page }) => {
    await page.evaluate(() => {
      window.__mks?.setActiveFuel(1);
      window.__mks?.parkAtPump();
    });
    await page.waitForTimeout(1000);
    expect((await state(page))?.actionLabel).not.toBe("ISI MINYAK / CAS");
    expect(await fuel(page)).toBe(1);
  });

  test("gudang: Cas bateri ialah cas perlahan, bukan serta-merta; menutup panel menghentikannya", async ({ page }) => {
    await page.evaluate(() => window.__mks?.setActiveFuel(0));
    await page.keyboard.press("KeyE");
    const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
    await expect(panel).toBeVisible({ timeout: 15_000 });
    await panel.getByText("Bengkel", { exact: true }).click();
    await panel.getByRole("button", { name: /^Cas bateri/ }).click();
    await expect.poll(() => fuel(page), { timeout: 10_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(2000);
    const mid = await state(page);
    expect(mid?.vehicle?.fuel ?? Number.POSITIVE_INFINITY).toBeLessThan((mid?.vehicle?.fuelCapacity ?? 0) / 2);
    await panel.getByRole("button", { name: "Tutup" }).click();
    await expect(panel).toBeHidden();
    const closed = await fuel(page);
    await page.waitForTimeout(1500);
    expect(await fuel(page)).toBeCloseTo(closed, 3);
  });
});
