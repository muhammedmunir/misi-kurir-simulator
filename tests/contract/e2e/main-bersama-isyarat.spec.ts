/**
 * E2E Pelan 062: isyarat tetap antara dua pemain sebenar dalam satu bilik.
 * Dijalankan oleh `playwright.online-tempatan.config.ts` (pelayan tiruan dengan `RoomHost` sebenar).
 */
import { type Browser, expect, test } from "@playwright/test";

async function pemain(browser: Browser, nama: string) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 800, height: 450 },
  });
  const page = await context.newPage();
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("region", { name: "Main bersama" }).getByLabel("Nama samaran").fill(nama);
  return page;
}

test("isyarat sampai kepada pemain lain, dan bilik seorang tiada butang isyarat", async ({ browser }) => {
  test.setTimeout(180_000);
  const ali = await pemain(browser, "Ali");
  const siti = await pemain(browser, "Siti");
  try {
    await ali.getByRole("button", { name: "Cipta bilik" }).click();
    const kod = ali.getByLabel("Kod bilik semasa");
    await expect(kod).toHaveText(/^[A-Z2-9]{6}$/, { timeout: 15_000 });
    await ali.getByRole("button", { name: "Masuk bandar" }).click();
    const bar = ali.getByRole("region", { name: "Bilik online" });
    await expect(bar).toContainText("1 pemain", { timeout: 30_000 });
    const butang = bar.getByRole("button", { name: "Isyarat", exact: true });
    await expect(butang).toHaveCount(0);

    await siti.getByLabel("Kod bilik", { exact: true }).fill(
      (
        await ali
          .getByText(/Bilik [A-Z2-9]{6}/)
          .first()
          .innerText()
      ).match(/[A-Z2-9]{6}/)?.[0] ?? "",
    );
    await siti.getByRole("button", { name: "Sertai", exact: true }).click();
    await siti.getByRole("button", { name: "Masuk bandar" }).click();
    await expect(siti.getByRole("region", { name: "Bilik online" })).toContainText("2 pemain", { timeout: 30_000 });

    await butang.click();
    const pilihan = ali.getByRole("group", { name: "Isyarat kepada pemain lain" });
    await expect(pilihan.getByRole("button")).toHaveCount(12);
    const kotak = await pilihan.boundingBox();
    expect(kotak && kotak.x >= 0 && kotak.x + kotak.width <= 800).toBe(true);
    const tinggi = ali.viewportSize()?.height ?? 0;
    expect(kotak && kotak.y + kotak.height <= tinggi).toBe(true);
    await ali.screenshot({ path: test.info().outputPath("isyarat.png") });
    await ali.keyboard.press("Escape");
    await expect(pilihan).toHaveCount(0);

    await butang.click();
    await pilihan.getByRole("button", { name: "Ikut saya" }).click();
    await expect(siti.getByText("Ali: Ikut saya")).toBeVisible({ timeout: 5_000 });
    await expect(ali.getByText("Anda: Ikut saya")).toBeVisible();
    await expect(pilihan).toHaveCount(0);
    await expect(siti.getByText("Ali: Ikut saya")).toHaveCount(0, { timeout: 15_000 });
    await expect(bar).toContainText("2 pemain");
  } finally {
    await ali.context().close();
    await siti.context().close();
  }
});
