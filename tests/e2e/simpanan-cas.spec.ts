import { expect, test } from "@playwright/test";

const readState = () => window.__mks?.state();

test("cas separa dan baki wang kekal selepas simpan dan muat semula", async ({ page, isMobile }) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Cas");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    const game = window.__mks;
    game?.kurierLama(20);
    game?.setMoney(5000);
    game?.goTo("zone-pickup-1");
    game?.beliKenderaan("e-moto-pantas");
    game?.gunaKenderaan("e-moto-pantas");
    game?.setActiveFuel(1);
    game?.parkAtCharger("stesen-cas-1");
  });
  await expect.poll(async () => (await page.evaluate(readState))?.actionLabel).toBe("CAS BATERI");
  if (isMobile) await page.getByRole("button", { name: "CAS BATERI", exact: true }).click();
  else await page.keyboard.press("KeyE");

  const panel = page.getByRole("region", { name: "Stesen cas" });
  await panel.getByRole("button", { name: "Mula cas" }).click();
  // Tenaga hanya mengalir selepas kurier mencucuk kabel.
  await expect
    .poll(async () => (await page.evaluate(readState))?.vehicle?.fuel, { timeout: 20_000 })
    .toBeGreaterThan(1);
  await panel.getByRole("button", { name: "Berhenti" }).click();
  await panel.getByRole("button", { name: "Tutup" }).click();
  const before = (await page.evaluate(readState))!;
  expect(before.vehicle!.fuel).toBeLessThan(before.vehicle!.fuelCapacity);

  await page.evaluate(() => window.__mks?.hentiAutosave());
  // Menu menyimpan dahulu, kemudian keluar.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect
    .poll(async () => (await page.evaluate(readState))?.vehicle?.fuel, { timeout: 60_000 })
    .toBeCloseTo(before.vehicle!.fuel, 5);
  expect((await page.evaluate(readState))?.money).toBeCloseTo(before.money!, 5);
  await expect(panel).toBeHidden();
});
