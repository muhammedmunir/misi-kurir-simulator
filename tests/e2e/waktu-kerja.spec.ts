import { type Page, expect, test } from "@playwright/test";

const MALAM = 21 * 60 + 30;
const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function mula(page: Page, url: string) {
  // Semua parsel prabayar ke Flat Sri Mawar, yang tutup pukul 8 malam.
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.95 + n * 1e-9;
    };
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

/** Satu parsel dimuat ke basikal dan pemain sudah berada di atasnya. */
async function muatSatu(page: Page) {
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
}

test("parsel dibawa balik sebelum 9 malam disimpan, kemudian pemain tidur di bilik sewa", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Aliran ini menguji kekunci E desktop; susun atur telefon diuji di bawah.");
  test.setTimeout(150_000);
  await mula(page, "/?touch=0");
  await muatSatu(page);

  await jamKe(page, 20 * 60);
  // Lompatan ke malam melukis semula semua cahaya; pelukis perisian mengambil beberapa saat bagi bingkai itu.
  await expect(page.locator(".hud-syif[data-tahap]")).toContainText("min ke gudang", { timeout: 15_000 });
  await expect(page.getByText(/Alamat sudah tutup\. Bawa balik parsel/)).toBeVisible();
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("AMBIL DI MOTOR");
  await page.keyboard.press("KeyE");
  await expect(page.getByText("Ambil parsel di basikal dahulu")).toBeVisible();
  await page.evaluate(() => window.__mks?.goToMotor());
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("AMBIL PARSEL");
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page))?.carry?.length).toBe(1);
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("PULANGKAN PARSEL");
  const sebelum = (await state(page))?.money;
  await page.keyboard.press("KeyE");
  await expect(page.getByRole("dialog")).toContainText("Disimpan untuk esok");
  await page.getByRole("button", { name: "Manifest baharu" }).click();
  expect((await state(page))?.money).toBe(sebelum);

  await jamKe(page, 21 * 60);
  const ringkasan = page.getByRole("dialog", { name: "Kerja hari 1 selesai" });
  await expect(ringkasan).toBeVisible();
  await expect(ringkasan).not.toContainText("Diambil kurier lain");
  await ringkasan.getByRole("button", { name: "Balik ke bilik sewa" }).click();
  await expect(ringkasan).toBeHidden();
  await expect(page.locator(".nav-hud")).toContainText("Bilik sewa anda");

  await page.evaluate(() => window.__mks?.goToTempat("rumah"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("MASUK RUMAH");
  await page.keyboard.press("KeyE");
  const tirai = page.locator(".tirai-pagi");
  // Tirai hanya 1.8 s: penantian dipasang sebelum butang ditekan, dan tulisan serta liputan HUD diperiksa bersama.
  const tiraiMuncul = page.waitForFunction(() => {
    const el = document.querySelector(".tirai-pagi");
    return (
      !!el?.textContent?.includes("Hari 2") &&
      [
        [0.5, 0.05],
        [0.95, 0.2],
        [0.05, 0.05],
      ].every(([x, y]) => el.contains(document.elementFromPoint(innerWidth * x, innerHeight * y)))
    );
  });
  await Promise.all([tiraiMuncul, page.getByRole("button", { name: "Tidur hingga 8 pagi" }).click()]);
  await expect(tirai).toBeHidden({ timeout: 20_000 });
  await expect(page.locator(".hud-top time")).toHaveText(/^08:/);

  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("BUKA GUDANG");
  await page.keyboard.press("KeyE");
  await expect(page.getByText("Dari semalam")).toHaveCount(1);
});

test("tidak sempat pulang: amaran pada hari pertama, tolakan mulai hari kedua", async ({ page, isMobile }) => {
  test.skip(isMobile, "satu profil cukup");
  test.setTimeout(150_000);
  await mula(page, "/?touch=0");
  await muatSatu(page);
  await page.evaluate(() => window.__mks?.goToTempat("gerai"));
  await jamKe(page, 21 * 60);
  const ringkasan = page.getByRole("dialog", { name: "Kerja hari 1 selesai" });
  await expect(ringkasan).toContainText("Hari pertama tiada tolakan");
  await page.keyboard.press("Escape");
  await expect(ringkasan).toBeHidden();
  await expect(page.getByText("Gudang buka 8 pagi")).toBeVisible();

  await page.evaluate(() => window.__mks?.goToTempat("gerai"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("SINGGAH GERAI");
  await page.keyboard.press("KeyE");
  const wang = (await state(page))?.money ?? 0;
  await page.getByRole("button", { name: /^Makan/ }).click();
  await expect(page.getByText("Anda kenyang")).toBeVisible();
  expect((await state(page))?.money).toBe(wang - 6);
  await page.keyboard.press("Escape");

  await page.evaluate(() => window.__mks?.goToTempat("rumah"));
  await page.keyboard.press("KeyE");
  await page.getByRole("button", { name: "Tidur hingga 8 pagi" }).click();
  await expect(page.locator(".tirai-pagi")).toBeHidden({ timeout: 20_000 });
  await muatSatu(page);
  await page.evaluate(() => window.__mks?.goToTempat("gerai"));
  await jamKe(page, 21 * 60);
  const kedua = page.getByRole("dialog", { name: "Kerja hari 2 selesai" });
  await expect(kedua).toContainText("Diambil kurier lain");
  expect((await state(page))?.cargo).toEqual([]);
});

for (const [lebar, tinggi] of [
  [568, 320],
  [640, 360],
  [863, 360],
] as const) {
  test(`HUD dan ringkasan malam ${lebar}×${tinggi} tidak bertindih`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "Susun atur telefon diuji pada profil Pixel 7.");
    test.setTimeout(120_000);
    await page.setViewportSize({ width: lebar, height: tinggi });
    await mula(page, "/?touch=1");
    await jamKe(page, 20 * 60);
    const notis = page.locator(".notis--waktu");
    await expect(notis).toBeVisible();
    const bawah = (await notis.boundingBox())!;
    const butang = (await page.locator(".touch-controls button").first().boundingBox())!;
    expect(bawah.y + bawah.height, "notis tidak menutup butang tindakan").toBeLessThanOrEqual(butang.y);
    await jamKe(page, MALAM);
    const ringkasan = page.getByRole("dialog", { name: "Kerja hari 1 selesai" });
    await expect(ringkasan).toBeVisible();
    for (const nama of ["Balik ke bilik sewa", "Pergi ke bengkel", "Singgah di gerai", "Jalan-jalan"]) {
      const b = ringkasan.getByRole("button", { name: nama });
      await b.scrollIntoViewIfNeeded();
      await expect(b).toBeInViewport({ ratio: 1 });
      expect((await b.boundingBox())?.height, nama).toBeGreaterThanOrEqual(44);
    }
    await ringkasan.getByRole("button", { name: "Jalan-jalan" }).tap();
    await expect(ringkasan).toBeHidden();
    await expect(page.locator(".hud-bottom__kira")).toHaveText("Gudang buka 8 pagi");
    await expect(page.locator(".nav-hud")).toContainText("Bilik sewa");
    const tindih = await page.evaluate(() => {
      const kotak = [".hud-top__status", ".nav-hud", ".minimap"].map(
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
  });
}
