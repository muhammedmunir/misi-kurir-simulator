/**
 * E2E satu dunia (Pelan 024): dua permainan solo bertemu di bandar awam. Ditulis oleh perancang.
 * Pemain memilih sekali, kedua-duanya nampak nama masing-masing, isyarat sampai, dan permainan solo tetap berjalan
 * apabila pelayan hilang.
 */
import { type BrowserContext, type Page, expect, test } from "@playwright/test";

const siap = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 }).toBe("siap");
const pemain = (page: Page) =>
  page.evaluate(async () => {
    const { useOnline } = await import("/src/lib/online-client.ts" as string);
    return useOnline.getState().players.length as number;
  });

async function mula(context: BrowserContext, nama: string, samaran: string) {
  const page = await context.newPage();
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill(nama);
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const tanya = page.getByRole("dialog", { name: "Main bersama pemain lain?" });
  await tanya.getByLabel("Nama samaran").fill("A!");
  await tanya.getByRole("button", { name: "Masuk bandar" }).click();
  await expect(tanya.getByRole("alert")).toContainText("3–16 aksara");
  await tanya.getByLabel("Nama samaran").fill(samaran);
  await tanya.getByRole("button", { name: "Masuk bandar" }).click();
  await siap(page);
  return page;
}

test("dua permainan solo bertemu di bandar awam", async ({ browser }) => {
  test.setTimeout(240_000);
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const a = await mula(ca, "Kurier Satu", "Aina");
  const b = await mula(cb, "Kurier Dua", "Badrul");
  await expect.poll(() => pemain(a), { timeout: 20_000 }).toBe(2);
  await expect.poll(() => pemain(b), { timeout: 20_000 }).toBe(2);

  // Teleport permainan solo diterima oleh pelayan, dan nama muncul di dunia rakan.
  await a.evaluate(() => window.__mks?.standAt(60, -4, Math.PI / 2));
  await b.evaluate(() => window.__mks?.standAt(66, -4, -Math.PI / 2));
  await expect(a.locator(".online-player-name")).toContainText("Badrul", { timeout: 20_000 });
  await expect(b.locator(".online-player-name")).toContainText("Aina", { timeout: 20_000 });

  await a.getByRole("button", { name: /^Bandar/ }).click();
  const panel = a.getByRole("region", { name: "Bandar" });
  await expect(panel).toContainText("2 pemain di bandar ini");
  await expect(panel.getByRole("list", { name: "Pemain di bandar" })).toContainText("Badrul");
  await expect(panel.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/.*bandar%3D/);
  await panel.getByRole("button", { name: "Hai!" }).click();
  await expect(panel).toHaveCount(0);
  await expect(b.getByRole("status").filter({ hasText: "Aina: Hai!" })).toBeVisible();

  // Rakan keluar: permainan solo diteruskan dan pilihan diingati.
  await cb.close();
  await expect.poll(() => pemain(a), { timeout: 20_000 }).toBe(1);
  await expect(a.locator(".online-player-name")).toHaveCount(0);
  await a.getByRole("button", { name: "Menu", exact: true }).click();
  await a.getByRole("button", { name: /Teruskan/ }).click();
  await expect(a.getByRole("dialog")).toHaveCount(0);
  await siap(a);
  await ca.close();
});

test("tanpa pelayan, permainan bermula seperti biasa tanpa ralat", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/awam", (r) => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem("mks-online-nama", "Aina");
    localStorage.setItem("mks-bandar", "awam");
  });
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Aina");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await siap(page);
  await expect(page.getByText("Berjalan", { exact: true })).toBeVisible();
  await expect(page.locator('.notis[data-jenis="ralat"]')).toHaveCount(0);
  await page.getByRole("button", { name: /^Bandar/ }).click();
  await expect(page.getByRole("region", { name: "Bandar" })).toContainText("Permainan anda tetap berjalan");
});
