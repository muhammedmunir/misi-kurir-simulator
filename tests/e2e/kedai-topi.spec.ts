import { expect, test } from "@playwright/test";

test("kedai topi: cuba, beli, pakai dan kekal selepas halaman dimuat semula", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  if (!isMobile) await page.setViewportSize({ width: 640, height: 480 });
  await page.goto(isMobile ? "/?touch=1" : "/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Topi");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.dunia === "siap");
  await page.evaluate(() => {
    window.__mks?.setMoney(400);
    window.__mks?.goTo("zone-delivery-7");
  });
  await expect
    .poll(() => page.evaluate(() => window.__mks?.state().actionLabel), { timeout: 15_000 })
    .toBe("BUKA BENGKEL");
  if (isMobile) await page.getByRole("button", { name: "BUKA BENGKEL", exact: true }).tap();
  else await page.keyboard.press("KeyE");

  const panel = page.getByRole("dialog").or(page.locator(".wh-tempat")).first();
  await panel.getByRole("button", { name: "Topi keledar" }).click();
  await expect(panel.getByRole("button", { name: "Sedang dipakai" })).toBeDisabled();

  await panel.getByRole("radio", { name: /^Merah/ }).focus();
  await page.keyboard.press("Space");
  await panel.locator("label", { hasText: "Songket" }).click();
  const beli = panel.getByRole("button", { name: /Beli dan pakai/ });
  await expect(beli).toContainText("RM260.00");
  // Butang beli kekal kelihatan tanpa menatal, juga pada telefon melintang.
  await expect(beli).toBeInViewport({ ratio: 1 });
  await beli.click();
  await expect(panel.getByRole("button", { name: "Sedang dipakai" })).toBeDisabled();
  await expect(panel).toContainText("RM140.00");

  await panel.getByRole("button", { name: "Tutup" }).click();
  // Menu menyimpan dahulu, kemudian keluar.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await page.waitForFunction(() => document.documentElement.dataset.dunia === "siap");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mks-topi"))).toBe("merah-songket-asal");
});
