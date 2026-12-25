import { expect, test } from "@playwright/test";

const LORI = "lori-kargo";
const FACTORY = "zone-industri-1";
const readState = () => window.__mks?.state();

test("lori aktif, palet dan kedudukan di dok kekal selepas muat semula", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Lori");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate((id) => window.__mks?.preparePallets(id, 3), FACTORY);
  const before = await page.evaluate(readState);
  expect(before.cargo).toHaveLength(3);
  expect(before.cargo.every((p) => p.pallet && p.target === FACTORY && p.status === "out_for_delivery")).toBe(true);
  await page.evaluate(() => window.__mks?.hentiAutosave());
  // Menu menyimpan dahulu, kemudian keluar.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();

  await expect.poll(async () => (await page.evaluate(readState)).nearbyZoneId, { timeout: 60_000 }).toBe(FACTORY);
  const after = await page.evaluate(readState);
  expect(after.activeVehicleId).toBe(LORI);
  expect(after.ownedVehicleIds).toContain(LORI);
  expect(after.cargo).toEqual(before.cargo);
  expect(after.pos.x).toBeCloseTo(before.pos.x);
  expect(after.pos.z).toBeCloseTo(before.pos.z);
  expect(after.motor.x).toBeCloseTo(before.motor.x);
  expect(after.motor.z).toBeCloseTo(before.motor.z);
  expect(errors).toEqual([]);
});
