import { type Page, expect, test } from "@playwright/test";

const MALAM = 21 * 60 + 30;
const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function mula(page: Page, url: string) {
  // Semua parsel prabayar ke Flat Sri Mawar, yang tutup pukul 9 malam.
  await page.addInitScript(() => {
    Math.random = () => 0.95;
  });
  await page.goto(url);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Malam");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
}
const jamKe = (page: Page, minit: number) => page.evaluate((m) => window.__mks?.setWorldMinutes(m), minit);

test("parsel yang tidak sempat dihantar dipulangkan, kemudian malam dilangkau ke pagi", async ({ page, isMobile }) => {
  test.skip(isMobile, "Aliran ini menguji kekunci E desktop; susun atur telefon diuji di bawah.");
  test.setTimeout(150_000);
  await mula(page, "/?touch=0");
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("BUKA GUDANG");
  await page.keyboard.press("KeyE");
  await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
  await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
  await page.evaluate(() => window.__mks?.goToMotor());
  await expect.poll(async () => (await state(page))?.nearbyZoneId).toBeNull();
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.carry).toEqual([]);

  await jamKe(page, MALAM);
  await expect(page.getByText("Syif malam, bayaran +50%")).toBeVisible();
  await expect(page.getByText(/Alamat sudah tutup\. Bawa balik parsel/)).toBeVisible();
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("PULANGKAN PARSEL");
  const sebelum = (await state(page))?.money ?? 0;
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.money).toBe(sebelum + 10);
  await page.getByRole("button", { name: "Manifest baharu" }).click();

  await page.getByRole("button", { name: "Tamat kerja" }).click();
  const ringkasan = page.getByRole("dialog", { name: "Kerja hari 1 selesai" });
  await expect(ringkasan).toContainText("RM10.00");
  await page.keyboard.press("Escape");
  await expect(ringkasan).toBeHidden();
  await page.getByRole("button", { name: "Tamat kerja" }).click();
  await page.getByRole("button", { name: "Terus ke 8 pagi" }).click();
  const tirai = page.locator(".tirai-pagi");
  await expect(tirai).toContainText("Hari 2");
  const atas = await tirai.evaluate((el) =>
    [[0.5, 0.05], [0.95, 0.2], [0.05, 0.05]].every(([x, y]) => el.contains(document.elementFromPoint(innerWidth * x, innerHeight * y))),
  );
  expect(atas, "tirai menutup seluruh HUD").toBe(true);
  await expect(tirai).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Tamat kerja" })).toBeHidden();
  await expect(page.locator(".hud-top time")).toHaveText(/^08:/);
});

for (const [lebar, tinggi] of [[568, 320], [640, 360], [863, 360]] as const) {
  test(`HUD syif malam ${lebar}×${tinggi} tidak bertindih`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "Susun atur telefon diuji pada profil Pixel 7.");
    test.setTimeout(120_000);
    await page.setViewportSize({ width: lebar, height: tinggi });
    await mula(page, "/?touch=1");
    await jamKe(page, MALAM);
    const tamat = page.getByRole("button", { name: "Tamat kerja" });
    await expect(tamat).toBeVisible();
    await expect(page.locator(".hud-notis .notis").first()).toBeVisible();
    const tindih = await page.evaluate(() => {
      const kotak = [".hud-top__status", ".nav-hud", ".minimap", ".hud-tamat", ".hud-notis .notis"].map(
        (s) => [s, document.querySelector(s)?.getBoundingClientRect()] as const,
      );
      return kotak.flatMap(([a, p], i) =>
        kotak.slice(i + 1).flatMap(([b, q]) => {
          if (!p || !q) return [`${p ? b : a} tiada`];
          const x = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          return x > 1 && y > 1 ? [`${a} + ${b}: ${Math.round(x)}×${Math.round(y)}`] : [];
        }),
      );
    });
    expect(tindih).toEqual([]);
    await tamat.click();
    const pagi = page.getByRole("button", { name: "Terus ke 8 pagi" });
    await pagi.scrollIntoViewIfNeeded();
    await expect(pagi).toBeInViewport();
  });
}
