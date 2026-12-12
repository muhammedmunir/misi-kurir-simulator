/**
 * E2E Pelan 047a — lobi "Main bersama" dengan pelayan bilik tempatan (`wrangler dev`).
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan oleh `playwright.online.config.ts` sahaja (GitHub Actions Ubuntu; Windows Smart App Control
 * menyekat workerd.exe pada mesin pemilik). Konfigurasi utama mengecualikan fail ini.
 * Prasyarat (dipasang C9 dalam `playwright.online.config.ts`):
 * - Worker tempatan mendengar di `MKS_ONLINE_URL` (lalai `http://127.0.0.1:8787`), dengan `GET /sihat` → 200;
 * - pelayan Vite ujian dimulakan dengan `VITE_ONLINE_URL` menunjuk ke Worker yang sama.
 *
 * UI yang dituntut:
 * - menu utama: butang "Main bersama" (hanya jika `VITE_ONLINE_URL` ditetapkan);
 * - lobi: `region` bernama "Main bersama"; input berlabel "Nama samaran"; butang "Cipta bilik";
 *   input berlabel "Kod bilik"; butang "Sertai"; butang "Kembali";
 * - dalam bilik: elemen berlabel "Kod bilik semasa" berisi kod 6 aksara; senarai `list` bernama
 *   "Pemain dalam bilik" (satu `listitem` setiap pemain bersambung; pemain sendiri ditanda "(anda)");
 *   butang "Keluar bilik";
 * - ralat: `alert` berteks BM (`errorText`).
 */
import { type Browser, type Page, expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

async function lobby(browser: Browser, name: string, isMobile: boolean) {
  const context = await browser.newContext(); // localStorage berasingan = peranti berasingan
  const page = await context.newPage();
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Main bersama/ }).click();
  const region = page.getByRole("region", { name: "Main bersama" });
  await expect(region).toBeVisible();
  await region.getByLabel("Nama samaran").fill(name);
  return { page, region };
}

const players = (page: Page) => page.getByRole("list", { name: "Pemain dalam bilik" }).getByRole("listitem");

async function createRoom(page: Page) {
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  const code = page.getByLabel("Kod bilik semasa");
  await expect(code).toHaveText(CODE, { timeout: 15_000 });
  return (await code.textContent())?.trim() ?? "";
}

async function joinRoom(page: Page, code: string) {
  await page.getByLabel("Kod bilik", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Sertai" }).click();
}

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Worker tempatan tidak hidup di ${ONLINE}`).toBe(200);
});

test("dua peranti: cipta, sertai, nampak senarai yang sama, keluar dikemas kini", async ({ browser, isMobile }) => {
  const a = await lobby(browser, "Ali", isMobile);
  const code = await createRoom(a.page);
  await expect(players(a.page)).toHaveCount(1);
  await expect(players(a.page).first()).toContainText("Ali");
  await expect(players(a.page).first()).toContainText("(anda)");

  const b = await lobby(browser, "Siti", isMobile);
  await joinRoom(b.page, code.toLowerCase()); // huruf kecil diterima
  await expect(b.page.getByLabel("Kod bilik semasa")).toHaveText(code, { timeout: 15_000 });
  for (const page of [a.page, b.page]) {
    await expect(players(page)).toHaveCount(2, { timeout: 10_000 });
    await expect(players(page).filter({ hasText: "Ali" })).toHaveCount(1);
    await expect(players(page).filter({ hasText: "Siti" })).toHaveCount(1);
  }
  await expect(players(b.page).filter({ hasText: "(anda)" })).toContainText("Siti");

  await b.page.getByRole("button", { name: "Keluar bilik" }).click();
  await expect(players(a.page)).toHaveCount(1, { timeout: 10_000 });
  await expect(b.page.getByRole("button", { name: "Cipta bilik" })).toBeVisible();

  // Menutup tab juga dikira keluar.
  await joinRoom(b.page, code);
  await expect(players(a.page)).toHaveCount(2, { timeout: 10_000 });
  await b.page.context().close();
  await expect(players(a.page)).toHaveCount(1, { timeout: 10_000 });
  await a.page.context().close();
});

test("kod yang tidak wujud dan kod salah bentuk memberi ralat BM", async ({ browser, isMobile }) => {
  const { page } = await lobby(browser, "Abu", isMobile);
  await joinRoom(page, "ZZZZZZ");
  await expect(page.getByRole("alert")).toContainText(/tidak ditemui/i, { timeout: 15_000 });
  await expect(page.getByLabel("Kod bilik semasa")).toHaveCount(0);

  await joinRoom(page, "AB1");
  await expect(page.getByRole("alert")).toContainText(/6 aksara/);
  await page.context().close();
});

test("nama samaran tidak sah ditolak sebelum menyambung", async ({ browser, isMobile }) => {
  const { page, region } = await lobby(browser, "<b>", isMobile);
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(page.getByRole("alert")).toContainText(/nama/i);
  await expect(page.getByLabel("Kod bilik semasa")).toHaveCount(0);
  await region.getByRole("button", { name: "Kembali" }).click();
  await expect(page.getByRole("button", { name: /Main bersama/ })).toBeVisible();
  await page.context().close();
});

test("identiti sama dalam dua tab: tab lama diganti, senarai tidak berganda", async ({ browser, isMobile }) => {
  const a = await lobby(browser, "Ali", isMobile);
  const code = await createRoom(a.page);
  const second = await a.page.context().newPage(); // konteks sama = localStorage sama = playerId sama
  await second.goto(`/?touch=${isMobile ? 1 : 0}`);
  await second.getByRole("button", { name: /Main bersama/ }).click();
  await second.getByLabel("Nama samaran").fill("Ali");
  await joinRoom(second, code);
  await expect(players(second)).toHaveCount(1, { timeout: 15_000 });
  await expect(a.page.getByRole("alert")).toContainText(/tab lain|peranti lain|diganti/i, { timeout: 10_000 });
  await a.page.context().close();
});
