import { expect, test } from "@playwright/test";

const MODEL = "**/models/city-kit-commercial/building-i.glb";

async function mula(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Gangguan");
  await page.getByRole("button", { name: "Mula Misi" }).click();
}

test("satu fail yang mendapat 503 dicuba semula dan bandar tetap siap", async ({ page }) => {
  let kali = 0;
  await page.route(MODEL, (route) => (++kali <= 2 ? route.fulfill({ status: 503 }) : route.continue()));
  await mula(page);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  expect(kali).toBeGreaterThanOrEqual(3);
});

test("fail yang terus gagal menunjukkan mesej dan butang, bukan skrin kosong", async ({ page }) => {
  // SwiftShader menghabiskan kerja lukis yang berbaris (kira-kira 50 s) sebelum halaman baharu berjalan; GPU 0.5 s.
  test.setTimeout(240_000);
  await page.route(MODEL, (route) => route.fulfill({ status: 503 }));
  await mula(page);
  await expect(page.getByRole("alert")).toContainText("Permainan tidak dapat dimuatkan", { timeout: 60_000 });
  await page.screenshot({ path: "test-results/skrin-ralat.png" });
  await page.unroute(MODEL);
  await page.getByRole("button", { name: "Muat semula" }).click();
  await expect(page.getByRole("button", { name: /Permainan Baru/ })).toBeVisible({ timeout: 120_000 });
});
