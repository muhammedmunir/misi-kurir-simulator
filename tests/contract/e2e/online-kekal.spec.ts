/**
 * E2E O3 dan O4: dua pemain bertemu di bandar awam, membeli kenderaan, dan memulihkan kemajuan dengan kod selepas data
 * pelayar dipadam. Ditulis oleh perancang. Dijalankan oleh `playwright.online-kekal.config.ts` (setiap rekod baharu
 * bermula dengan RM 700).
 */
import { type Browser, type Page, expect, test } from "@playwright/test";

async function lobi(browser: Browser, nama: string, lebar = 800) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: lebar, height: 800 },
  });
  const page = await context.newPage();
  const ralat: string[] = [];
  page.on("pageerror", (e) => ralat.push(e.message));
  await buka(page, nama);
  return { page, context, ralat };
}

async function buka(page: Page, nama: string) {
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByLabel("Nama samaran").fill(nama);
}
const kenderaan = (page: Page) => page.getByRole("radiogroup", { name: "Kenderaan" }).getByRole("radio");
const kodBilik = async (page: Page) => (await page.locator(".online-lobby__invite code").textContent())?.trim();

test("bandar awam, pembelian dan kod pemulihan", async ({ browser }) => {
  test.setTimeout(150_000);
  const ali = await lobi(browser, "Ali");
  await ali.page.getByRole("button", { name: "Masuk bandar awam" }).click();
  await expect(ali.page.getByText("RM700.00").first()).toBeVisible({ timeout: 20_000 });
  await expect(kenderaan(ali.page)).toHaveCount(1);
  await expect(ali.page.getByRole("radio", { name: "Basikal" })).toBeChecked();

  const siti = await lobi(browser, "Siti", 390);
  await siti.page.getByRole("button", { name: "Masuk bandar awam" }).click();
  await expect(siti.page.getByText("2/8 pemain")).toBeVisible({ timeout: 20_000 });
  await expect(ali.page.getByText("2/8 pemain")).toBeVisible();
  const limpah = await siti.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(limpah, "tiada skrol mendatar pada telefon").toBeLessThanOrEqual(0);

  await expect(ali.page.getByRole("button", { name: "Beli Lori Kargo" })).toBeDisabled();
  await ali.page.getByRole("button", { name: "Beli E-Skuter Gen-2" }).click();
  await expect(ali.page.getByText("RM50.00").first()).toBeVisible();
  await expect(kenderaan(ali.page)).toHaveCount(2);
  await expect(ali.page.getByRole("radio", { name: "E-Skuter Gen-2" })).toBeChecked();

  await ali.page.getByRole("button", { name: "Jana kod pemulihan" }).click();
  const kod = ali.page.locator(".online-lobby__kod code");
  await expect(kod).toHaveText(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  const nilai = (await kod.textContent()) as string;
  await ali.page.getByRole("button", { name: "Keluar bilik" }).click();
  await ali.page.evaluate(() => localStorage.clear());
  await buka(ali.page, "Ali");
  await ali.page.getByRole("button", { name: /Buka Profil/ }).click();

  await ali.page.getByText("Ada kod pemulihan?").click();
  const medan = ali.page.getByLabel("Kod pemulihan");
  await medan.fill("ABC");
  await ali.page.getByRole("button", { name: "Pulihkan kemajuan" }).click();
  await expect(ali.page.getByRole("alert")).toContainText("16 aksara");
  await medan.fill(nilai.toLowerCase());
  await ali.page.getByRole("button", { name: "Pulihkan kemajuan" }).click();
  await expect(ali.page.getByText(/Kemajuan dipulihkan/)).toBeVisible();
  await ali.page.getByRole("button", { name: "Kembali" }).click();
  await ali.page.getByRole("button", { name: /Main bersama/ }).click();
  await ali.page.getByLabel("Nama samaran").fill("Ali");
  await ali.page.getByRole("button", { name: "Masuk bandar awam" }).click();
  await expect(ali.page.getByText("RM50.00").first()).toBeVisible({ timeout: 20_000 });
  await expect(kenderaan(ali.page)).toHaveCount(2);
  expect([...ali.ralat, ...siti.ralat]).toEqual([]);
  await ali.context.close();
  await siti.context.close();
});

test("bilik berkod memakai rekod yang sama", async ({ browser }) => {
  const { page, context } = await lobi(browser, "Mei");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(page.getByText("RM700.00").first()).toBeVisible({ timeout: 20_000 });
  const pertama = await kodBilik(page);
  await page.getByRole("button", { name: "Beli E-Skuter Gen-2" }).click();
  await expect(kenderaan(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Keluar bilik" }).click();
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(kenderaan(page)).toHaveCount(2, { timeout: 20_000 });
  expect(await kodBilik(page)).not.toBe(pertama);
  await context.close();
});
