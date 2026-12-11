import { expect, test } from "@playwright/test";

const target = "zone-delivery-9";

test("E menyerahkan paket yang dipegang apabila dua paket menuju Flat Sri Mawar", async ({ page, isMobile }) => {
  test.skip(isMobile, "Regresi ini menguji kekunci E desktop.");
  test.setTimeout(120_000);
  // Semua paket prabayar ke alamat yang sama.
  await page.addInitScript(() => {
    Math.random = () => 0.95;
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const state = () => page.evaluate(() => window.__mks?.state());
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state())?.actionLabel).toBe("BUKA GUDANG");
  await page.keyboard.press("KeyE");
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
    await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  }
  await page.getByRole("button", { name: "Bertolak (2 parsel)" }).click();
  const before = await state();
  const [first, second] = before?.cargo ?? [];
  expect(first?.target).toBe(target);
  expect(second?.target).toBe(target);
  await page.evaluate(() => window.__mks?.goToMotor());
  await expect.poll(async () => (await state())?.nearbyZoneId).toBeNull();
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state())?.carry).toEqual([]);
  await page.evaluate((id) => window.__mks?.parkAt(id), target);
  await page.keyboard.press("KeyE");
  const held = (await state())?.carry ?? [];
  expect(held).toHaveLength(1);
  expect([first.id, second.id]).toContain(held[0]);
  await page.evaluate((id) => {
    window.__mks?.goTo(id);
    window.__mks?.setNextCustomer("home");
  }, target);
  await expect.poll(async () => (await state())?.nearbyZoneId).toBe(target);
  await page.keyboard.press("KeyE");
  await expect(page.getByRole("dialog", { name: "Panel Serah Terima" })).toBeVisible();
  await page.getByRole("button", { name: "Ambil bukti" }).click();
  await page.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect
    .poll(async () => (await state())?.cargo.find((packet) => packet.id === held[0])?.status)
    .toBe("delivered");
  const after = await state();
  expect(after?.cargo.find((packet) => packet.id !== held[0])?.status).toBe("out_for_delivery");
  expect(after?.money).toBeGreaterThan(before?.money ?? Number.POSITIVE_INFINITY);
});
