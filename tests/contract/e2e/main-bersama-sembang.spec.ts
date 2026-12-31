/**
 * E2E: sembang taip bebas antara dua pemain sebenar dalam bilik berkod.
 * Dijalankan oleh `playwright.online-tempatan.config.ts` (pelayan tiruan dengan `RoomHost` sebenar).
 */
import { type Browser, expect, test } from "@playwright/test";

async function pemain(browser: Browser, nama: string, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport });
  const page = await context.newPage();
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("region", { name: "Main bersama" }).getByLabel("Nama samaran").fill(nama);
  return page;
}

test("mesej ditaip, ditapis, dibaca rakan sebilik dan boleh disenyapkan", async ({ browser }) => {
  test.setTimeout(180_000);
  const ali = await pemain(browser, "Ali", { width: 1000, height: 600 });
  const siti = await pemain(browser, "Siti", { width: 851, height: 393 });
  try {
    await ali.getByRole("button", { name: "Cipta bilik" }).click();
    const kod = ali.getByLabel("Kod bilik semasa");
    await expect(kod).toHaveText(/^[A-Z2-9]{6}$/, { timeout: 15_000 });
    const teksKod = await kod.innerText();
    await ali.getByRole("button", { name: "Masuk bandar" }).click();
    const bar = ali.getByRole("region", { name: "Bilik online" });
    await expect(bar).toContainText("1 pemain", { timeout: 30_000 });
    await expect(bar.getByRole("button", { name: "Sembang" })).toHaveCount(0);
    await siti.getByLabel("Kod bilik", { exact: true }).fill(teksKod);
    await siti.getByRole("button", { name: "Sertai", exact: true }).click();
    await siti.getByRole("button", { name: "Masuk bandar" }).click();
    const barSiti = siti.getByRole("region", { name: "Bilik online" });
    await expect(barSiti).toContainText("2 pemain", { timeout: 30_000 });

    await bar.getByRole("button", { name: "Sembang" }).click();
    const kotak = ali.getByRole("region", { name: "Sembang bilik" });
    const medan = kotak.getByLabel("Mesej");
    await expect(medan).toBeFocused();
    // Menaip kekunci gerakan dan tindakan tidak menggerakkan kurier.
    await medan.pressSequentially("wasd ef call 012-345 6789");
    await medan.press("Enter");
    await expect(kotak.getByRole("listitem").filter({ hasText: "Anda wasd ef call ***" })).toBeVisible();
    await expect(medan).toHaveValue("");
    await expect(medan).not.toBeFocused();
    await expect(barSiti.locator(".notis--sembang")).toContainText("Ali wasd ef call ***");
    const belon = siti.locator(".online-player-kata");
    await expect(belon).toContainText("wasd ef call");
    await siti.screenshot({ path: test.info().outputPath("belon.png") });

    await barSiti.getByRole("button", { name: "Sembang" }).click();
    const kotakSiti = siti.getByRole("region", { name: "Sembang bilik" });
    await expect(kotakSiti.getByRole("listitem").filter({ hasText: "Ali wasd" })).toBeVisible();
    await kotakSiti.getByText("Senyapkan pemain").click();
    const senyap = kotakSiti.getByRole("button", { name: "Senyapkan" });
    for (const el of [kotakSiti, senyap]) {
      const b = await el.boundingBox();
      expect(b && b.x >= 0 && b.x + b.width <= 851 && b.y + b.height <= 393, JSON.stringify(b)).toBe(true);
    }
    await siti.screenshot({ path: test.info().outputPath("senyap.png") });
    await senyap.click();
    await expect(kotakSiti.getByText(/wasd/)).toHaveCount(0);
    await expect(belon).toHaveCount(0);

    await ali.keyboard.press("/");
    await expect(medan).toBeFocused();
    await medan.fill("masih di sana?");
    await medan.press("Enter");
    await expect(kotak.getByText("masih di sana?")).toBeVisible();
    await ali.screenshot({ path: test.info().outputPath("kotak.png") });
    await expect(kotakSiti.getByText("masih di sana?")).toHaveCount(0);
    await medan.press("Escape");
    await expect(kotak).toHaveCount(0);
  } finally {
    await ali.context().close();
    await siti.context().close();
  }
});
