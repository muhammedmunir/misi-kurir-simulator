/** E2E: log masuk Google dengan skrip Google tiruan. Pengesahan token sebenar diuji dalam `src/bersama/google.test.ts`. */
import { type Browser, type Page, expect, test } from "@playwright/test";

/** Butang tiruan memanggil balik dengan token `ujian.<akaun>.<nonce>` yang difahami oleh pelayan tiruan. */
const skrip = (akaun: string) => `
  let t;
  window.google = { accounts: { id: {
    initialize(x) { t = x; },
    renderButton(el) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = "Google tiruan";
      b.onclick = () => t.callback({ credential: "ujian.${akaun}." + t.nonce });
      el.replaceChildren(b);
    },
  } } };`;

async function peranti(browser: Browser, akaun: string, lebar: number) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: lebar, height: 760 },
  });
  const minta: string[] = [];
  await context.route("https://accounts.google.com/**", (route) => {
    minta.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: skrip(akaun) });
  });
  const page = await context.newPage();
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  return { page, context, minta };
}
/** Dari lobi ke Profil: akaun tidak lagi diurus di dalam lobi. */
async function masuk(page: Page) {
  await page.getByRole("button", { name: /Buka Profil/ }).click();
  await page.getByRole("button", { name: "Google tiruan" }).click();
}
async function keLobi(page: Page) {
  await page.getByRole("button", { name: "Kembali" }).click();
  await page.getByRole("button", { name: /Main bersama/ }).click();
}
async function beli(page: Page, nama: string) {
  await page.getByLabel("Nama samaran").fill(nama);
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(page.getByText("RM700.00").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Beli E-Skuter Gen-2" }).click();
  await expect(page.getByText("RM50.00").first()).toBeVisible();
  await page.getByRole("button", { name: "Keluar bilik" }).click();
}

test("kemajuan dibuka di peranti kedua dengan akaun Google yang sama", async ({ browser }) => {
  test.setTimeout(120_000);
  const akaun = String(Date.now());
  const laptop = await peranti(browser, akaun, 1280);
  await beli(laptop.page, "Ali");
  expect(laptop.minta, "skrip Google tidak dimuat sebelum diminta").toEqual([]);
  await masuk(laptop.page);
  await expect(laptop.page.getByText(/kini dipautkan dengan akaun Google/)).toBeVisible();

  const telefon = await peranti(browser, akaun, 360);
  await beli(telefon.page, "Siti");
  await masuk(telefon.page);
  const tanya = telefon.page.getByRole("alertdialog", { name: "Guna kemajuan akaun Google?" });
  await expect(tanya).toContainText("RM50.00, tahap 3, 2 kenderaan");
  expect(await telefon.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await tanya.getByRole("button", { name: "Kekalkan kemajuan peranti ini" }).click();
  await expect(tanya).toBeHidden();
  await telefon.page.getByRole("button", { name: "Google tiruan" }).click();
  await tanya.getByRole("button", { name: "Guna kemajuan akaun Google" }).click();
  await expect(telefon.page.getByText(/sudah dibuka pada peranti ini/)).toBeVisible();

  for (const { page } of [laptop, telefon]) {
    await keLobi(page);
    await page.getByRole("button", { name: "Cipta bilik" }).click();
    await expect(page.getByText("RM50.00").first()).toBeVisible({ timeout: 20_000 });
  }
  await laptop.context.close();
  await telefon.context.close();
});

test("skrip Google yang disekat memberi mesej dan tidak menghalang tetamu", async ({ page }) => {
  await page.route("https://accounts.google.com/**", (route) => route.abort());
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("button", { name: /Buka Profil/ }).click();
  await expect(page.getByRole("alert")).toContainText("Google tidak dapat dimuat");
  await keLobi(page);
  await page.getByLabel("Nama samaran").fill("Mei");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(page.getByText("RM700.00").first()).toBeVisible({ timeout: 20_000 });
});
