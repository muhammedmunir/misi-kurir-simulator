/** E2E: satu permainan penuh dalam akaun Google, dari menu utama, pada dua peranti. Ditulis oleh perancang. */
import { type Browser, type Page, expect, test } from "@playwright/test";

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

async function peranti(browser: Browser, akaun: string, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport });
  await context.route("https://accounts.google.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: skrip(akaun) }),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  await page.goto("/?touch=0");
  await expect(page.getByRole("navigation", { name: "Menu utama" })).toBeVisible({ timeout: 60_000 });
  // Menu kekal inert sehingga skrin pembuka selesai memuat bandar.
  await expect(page.locator("#root")).not.toHaveAttribute("inert", { timeout: 60_000 });
  return { page, context };
}
const siap = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 }).toBe("siap");
const pemain = (page: Page) =>
  page.evaluate(async () => {
    const { useGameStateStore } = await import("/src/store/gamestate.ts" as string);
    const { player, career } = useGameStateStore.getState();
    return player ? { nama: player.name, wang: player.money, hari: career.day } : null;
  });
async function mulaBaharu(page: Page, nama: string, wang: number) {
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill(nama);
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  await siap(page);
  await page.evaluate((w) => {
    window.__mks?.kurierLama(8);
    window.__mks?.setMoney(w);
  }, wang);
  await keMenu(page);
}
async function keMenu(page: Page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible();
}
/** Log masuk dari kad kurier di atas menu, yang membuka Profil. */
async function masuk(page: Page) {
  await page.getByRole("button", { name: /^Profil: / }).click();
  await page.getByRole("button", { name: "Google tiruan" }).click();
}
const tiadaLimpah = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("tukar telefon: log masuk di menu membuka permainan yang sama", async ({ browser }) => {
  test.setTimeout(240_000);
  const akaun = `penuh${Date.now()}`;
  const laptop = await peranti(browser, akaun, { width: 1280, height: 720 });
  await expect(laptop.page.getByRole("button", { name: /Sudah pernah main\? Log masuk/ })).toBeVisible();
  await mulaBaharu(laptop.page, "Aina", 3_210);
  await expect(laptop.page.getByRole("button", { name: /Tetamu, belum disimpan/ })).toBeVisible();
  await masuk(laptop.page);
  await expect(laptop.page.getByText(/kini dipautkan dengan akaun Google/)).toBeVisible();
  await laptop.page.getByRole("button", { name: "Kembali" }).click();
  await expect(laptop.page.getByRole("button", { name: /^Profil: Aina.*Disimpan/ })).toBeVisible();

  const telefon = await peranti(browser, akaun, { width: 823, height: 360 });
  await masuk(telefon.page);
  await expect(telefon.page.getByText(/sudah dibuka pada peranti ini/)).toBeVisible();
  await tiadaLimpah(telefon.page);
  await telefon.page.getByRole("button", { name: "Kembali" }).click();
  await expect(telefon.page.getByRole("button", { name: /Teruskan/ })).toContainText("RM3,210.00");
  expect(await pemain(telefon.page)).toEqual(await pemain(laptop.page));

  // Telefon menyambung permainan; laptop membukanya semula tanpa sebarang soalan.
  await telefon.page.getByRole("button", { name: /Teruskan/ }).click();
  await telefon.page.getByRole("button", { name: "Main bersendirian" }).click();
  await siap(telefon.page);
  await telefon.page.evaluate(() => window.__mks?.setMoney(4_000));
  const dihantar = telefon.page.waitForResponse(
    (r) => r.url().endsWith("/pemain/selaras") && (r.request().postData() ?? "").includes('"money":4000'),
  );
  await keMenu(telefon.page);
  expect((await dihantar).status()).toBe(200);
  await laptop.page.reload();
  await expect(laptop.page.getByRole("button", { name: /Teruskan/ })).toContainText("RM4,000.00", { timeout: 60_000 });
  await expect(laptop.page.getByRole("dialog")).toHaveCount(0);
  await laptop.context.close();
  await telefon.context.close();
});

test("dua permainan berlainan: pemain memilih, dan tiada yang diganti sebelum itu", async ({ browser }) => {
  test.setTimeout(240_000);
  const akaun = `pilih${Date.now()}`;
  const laptop = await peranti(browser, akaun, { width: 1280, height: 720 });
  await mulaBaharu(laptop.page, "Aina", 2_000);
  await expect(laptop.page.getByRole("button", { name: /Tetamu, belum disimpan/ })).toBeVisible();
  await masuk(laptop.page);
  await expect(laptop.page.getByText(/kini dipautkan dengan akaun Google/)).toBeVisible();
  await laptop.context.close();

  const telefon = await peranti(browser, akaun, { width: 823, height: 309 });
  await mulaBaharu(telefon.page, "Badrul", 900);
  await masuk(telefon.page);
  const pilih = telefon.page.getByRole("dialog", { name: "Permainan mana yang mahu disambung?" });
  await expect(pilih.getByRole("region", { name: "Akaun Google" })).toContainText("Aina");
  await expect(pilih.getByRole("region", { name: "Akaun Google" })).toContainText("RM2,000.00");
  await expect(pilih.getByRole("region", { name: "Peranti ini" })).toContainText("Badrul");
  for (const butang of await pilih.getByRole("button").all()) {
    const kotak = await butang.boundingBox();
    expect(kotak && kotak.y >= 0 && kotak.y + kotak.height <= 309, "butang kelihatan tanpa skrol").toBe(true);
    expect(kotak?.height).toBeGreaterThanOrEqual(44);
  }
  await pilih.getByRole("button", { name: "Putuskan kemudian" }).click();
  expect((await pemain(telefon.page))?.nama).toBe("Badrul");

  await telefon.page.getByRole("button", { name: "Kembali" }).click();
  await telefon.page.reload();
  await expect(pilih).toBeVisible({ timeout: 60_000 });
  await telefon.page.keyboard.press("Escape");
  await telefon.page.getByRole("button", { name: /^Profil: .*Pilih permainan/ }).click();
  await pilih.getByRole("button", { name: "Buka dari Google" }).click();
  await expect(pilih).toBeHidden();
  await expect(telefon.page.getByRole("button", { name: /Teruskan/ })).toContainText("RM2,000.00");
  expect((await pemain(telefon.page))?.nama).toBe("Aina");

  // Yang tidak dipilih masih ada di Profil selama 30 hari.
  await telefon.page.getByRole("button", { name: /^Profil: / }).click();
  await expect(telefon.page.getByText("Permainan lama: Badrul")).toBeVisible();
  await telefon.page.getByRole("button", { name: "Buka semula" }).click();
  await expect(telefon.page.getByText("Permainan lama: Aina")).toBeVisible();
  expect((await pemain(telefon.page))?.nama).toBe("Badrul");
  await telefon.context.close();
});

test("permainan yang baru bermula mengalah kepada akaun tanpa soalan", async ({ browser }) => {
  test.setTimeout(240_000);
  const akaun = `mula${Date.now()}`;
  const laptop = await peranti(browser, akaun, { width: 1280, height: 720 });
  await mulaBaharu(laptop.page, "Aina", 2_000);
  await masuk(laptop.page);
  await expect(laptop.page.getByText(/kini dipautkan dengan akaun Google/)).toBeVisible();
  await laptop.context.close();

  const telefon = await peranti(browser, akaun, { width: 823, height: 360 });
  await telefon.page.getByRole("button", { name: /Permainan Baru/ }).click();
  await telefon.page.getByPlaceholder("Nama kurier...").fill("Chong");
  await telefon.page.getByRole("button", { name: "Mula Misi" }).click();
  await telefon.page.getByRole("button", { name: "Main bersendirian" }).click();
  await siap(telefon.page);
  await keMenu(telefon.page);
  await masuk(telefon.page);
  await expect(telefon.page.getByText(/sudah dibuka pada peranti ini/)).toBeVisible();
  await expect(telefon.page.getByRole("dialog")).toHaveCount(0);
  await expect(telefon.page.getByText("Permainan lama: Chong")).toBeVisible();
  expect((await pemain(telefon.page))?.nama).toBe("Aina");
  await telefon.context.close();
});
