/**
 * E2E Pelan 042 bahagian G — simpanan van + kotak pukal bertahan melalui muat semula.
 *
 * Aliran: beli van → guna van → buka gudang (kotak pukal menjana) → muat semua →
 * bertolak → henti autosave → reload → Teruskan → van kekal dimiliki + aktif dan
 * kotak pukal kekal dalam kargo, tanpa ralat konsol.
 */
import { expect, test } from "@playwright/test";

const VAN = "van-kargo";
const readState = () => window.__mks?.state();

test.describe.configure({ timeout: 240_000 });

test("van dimiliki + aktif dengan kotak pukal dalam kargo bertahan melalui simpan → muat semula", async ({
  page,
  isMobile,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.goto(`/?touch=${isMobile ? 1 : 0}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Van Pukal");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  // Canvas hanya wujud selepas Scene.GAME; chunk lazy + WebGL lambat di mesin ini.
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);

  const state = () => page.evaluate(readState);

  // Beli dan guna van di gudang.
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(40000);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect.poll(async () => (await state()).nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.evaluate((id) => {
    window.__mks?.beliKenderaan(id);
    window.__mks?.gunaKenderaan(id);
  }, VAN);
  await expect.poll(async () => (await state()).activeVehicleId, { timeout: 15_000 }).toBe(VAN);

  // Buka gudang: kotak pukal menjana (restock van), muat semuanya, bertolak.
  await expect.poll(async () => (await state()).actionLabel, { timeout: 30_000 }).toBe("BUKA GUDANG");
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel).toBeVisible({ timeout: 15_000 });
  await expect(panel.getByText("Pukal").first()).toBeVisible({ timeout: 15_000 });
  // Kotak pukal bermula "Belum imbas": imbas dahulu, baru muat (seperti kerjaya.spec).
  for (let i = 0; i < 12; i++) {
    const imbas = panel.getByRole("button", { name: "Imbas", exact: true });
    if (await imbas.count()) await imbas.first().click();
    const muat = panel.getByRole("button", { name: "Muat", exact: true });
    if (await muat.count()) await muat.first().click();
  }
  await page.getByRole("button", { name: /^Bertolak \(/ }).click();
  const before = await state();
  expect(before?.cargo.length).toBeGreaterThan(0);

  // Autosave ditulis semasa bertolak; henti dahulu supaya reload membaca simpanan ini.
  await page.evaluate(() => window.__mks?.hentiAutosave());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();

  await expect.poll(async () => (await state()).activeVehicleId, { timeout: 60_000 }).toBe(VAN);
  const after = await state();
  expect(after?.ownedVehicleIds).toContain(VAN);
  expect(after?.cargo.map((p) => p.id).sort()).toEqual(before?.cargo.map((p) => p.id).sort());
  expect(after?.cargo.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
