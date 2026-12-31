import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

test("Abang Din menetapkan sasaran, dan Kak Lina menjual kenderaan di halaman", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() =>
    localStorage.setItem("mks-tutorial", JSON.stringify({ selesai: true, kekal: true, petua: [] })),
  );
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Baharu");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const tindakan = async (label: string) => {
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };
  const sasaran = page.locator(".hud-top__sasaran");
  await expect(sasaran).toContainText("E-Skuter");

  await page.evaluate(() => window.__mks?.standAt(16.4, 15.6, -1));
  await tindakan("MINTA NASIHAT");
  const din = page.getByRole("region", { name: "Abang Din" });
  await expect(din).toContainText("Setiap parsel menaikkan level awak");
  await din.getByRole("radio", { name: /Rak dinding/ }).check();
  await expect(din.getByRole("button", { name: "Perlu Lv.10 Rak dinding" })).toBeDisabled();
  await din.getByRole("button", { name: "Tutup" }).click();
  await expect(sasaran).toContainText("Rak dinding");

  // Jauh dari meja isihan: kenderaan yang dibeli daripada Kak Lina boleh terus digunakan.
  await page.evaluate(() => {
    window.__mks?.addXP(250);
    window.__mks?.setMoney(1000);
    window.__mks?.standAt(23.2, 8.4, 0.7);
  });
  await tindakan("TENGOK KENDERAAN");
  const lina = page.getByRole("region", { name: "Kak Lina" });
  await lina.getByRole("button", { name: "Beli E-Skuter Gen-2" }).click();
  await expect(lina.getByRole("status")).toHaveText("E-Skuter Gen-2 dibeli");
  expect((await state(page))?.nearbyZoneId).toBeNull();
  await lina.getByRole("button", { name: "Guna E-Skuter Gen-2" }).click();
  await expect.poll(async () => (await state(page))?.activeVehicleId).toBe("gen-2-matic");
  expect((await state(page))?.money).toBe(350);
});
