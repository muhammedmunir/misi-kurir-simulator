import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("Kamera menyorokkan HUD, mengambil gambar dunia dan memulangkan permainan", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false });
  });
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Aisyah");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");

  const kamera = page.getByRole("button", { name: "Kamera", exact: true });
  if (!(await kamera.isVisible())) await page.getByRole("button", { name: "Telefon", exact: true }).click();
  await kamera.click();
  const pemidang = page.getByRole("region", { name: "Kamera" });
  await expect(pemidang).toBeVisible();
  await expect(page.locator(".hud-top__balance")).toBeHidden();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();

  await pemidang.getByRole("button", { name: "Pandang kamera" }).click();
  await pemidang.getByRole("button", { name: "Ambil gambar" }).click();
  const siap = page.getByRole("region", { name: "Gambar siap" });
  await expect(siap.getByRole("img")).toBeVisible({ timeout: 20_000 });
  // Gambar mesti memuatkan dunia, bukan kanvas kosong: warna di tengahnya berbeza-beza.
  const ragam = await siap.getByRole("img").evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const k = document.createElement("canvas");
    k.width = 64;
    k.height = 36;
    const c = k.getContext("2d");
    c?.drawImage(img, 0, 0, 64, 36);
    const d = c?.getImageData(0, 0, 64, 30).data ?? [];
    return new Set(Array.from({ length: d.length / 4 }, (_, i) => `${d[i * 4] >> 4},${d[i * 4 + 1] >> 4}`)).size;
  });
  expect(ragam).toBeGreaterThan(12);

  const muatTurun = page.waitForEvent("download");
  await siap.getByRole("button", { name: "Kongsi gambar" }).click();
  const fail = await muatTurun;
  expect(fail.suggestedFilename()).toBe("Misi Kurir.jpg");
  expect((await readFile(await fail.path())).length).toBeGreaterThan(20_000);
  await expect(siap.getByText("Gambar disimpan dalam muat turun")).toBeVisible();

  await siap.getByRole("button", { name: "Sambung bermain" }).click();
  await expect(page.locator(".hud-top__balance")).toBeVisible();
});
