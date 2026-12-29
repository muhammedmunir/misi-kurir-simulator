import { expect, test } from "@playwright/test";

type Kotak = [x: number, y: number, tinggi: number];

test("skrin pembuka bertukar menjadi menu tanpa menganjakkan logo dan tajuk", async ({ page }) => {
  await page.addInitScript(() => {
    const kotak = (pemilih: string) => {
      const r = document.querySelector(pemilih)?.getBoundingClientRect();
      return r && [r.x, r.y, r.height];
    };
    const id = setInterval(() => {
      const menu = kotak(".menu .menu__jenama h1");
      const pembuka = kotak(".mula__jenama strong");
      if (!menu || !pembuka) return;
      clearInterval(id);
      Object.assign(window, {
        __jajar: [
          [pembuka, menu],
          [kotak(".mula__jenama svg"), kotak(".menu .menu__jenama svg")],
        ],
      });
    }, 20);
  });
  await page.goto("/");
  const jajar = await page.waitForFunction(() => (window as unknown as { __jajar?: [Kotak, Kotak][] }).__jajar);
  for (const [pembuka, menu] of (await jajar.jsonValue()) as [Kotak, Kotak][])
    pembuka.forEach((nilai, i) => expect(Math.abs(nilai - menu[i])).toBeLessThan(1));

  await expect(page.locator("#mula")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Permainan Baru" })).toBeVisible();
  const gambar = page.locator(".latar img");
  expect(await gambar.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);

  await page.getByRole("button", { name: "Permainan Baru" }).click();
  const helaian = await page.locator(".new-courier").boundingBox();
  const lebar = page.viewportSize()?.width ?? 0;
  expect((helaian?.x ?? 0) + (helaian?.width ?? lebar)).toBeLessThanOrEqual(lebar);
});

test("seluruh bandar dimuat di skrin pembuka; menu dan permainan tidak memuat apa-apa lagi", async ({ page }) => {
  const lewat: string[] = [];
  let terbuka = false;
  page.on("request", (r) => {
    if (terbuka && /\.(glb|webp|png|jpg|wasm)(\?|$)/.test(r.url())) lewat.push(new URL(r.url()).pathname);
  });
  await page.addInitScript(() => {
    const peratus: number[] = [];
    Object.assign(window, { __peratus: peratus });
    setInterval(() => {
      const teks = document.getElementById("mula-peratus")?.textContent;
      if (teks) peratus.push(Number.parseInt(teks, 10));
    }, 50);
  });
  await page.goto("/");
  // Selagi bandar belum siap, menu di bawah tidak boleh ditekan atau difokus.
  await expect(page.locator("#root")).toHaveAttribute("inert", "");
  await expect(page.locator("#mula")).toHaveCount(0, { timeout: 60_000 });
  terbuka = true;
  await expect(page.locator("#root")).not.toHaveAttribute("inert");
  const peratus = await page.evaluate(() => (window as unknown as { __peratus: number[] }).__peratus);
  expect(peratus).toEqual([...peratus].sort((a, b) => a - b));
  expect(peratus.at(-1)).toBe(100);

  await page.getByRole("button", { name: "Permainan Baru" }).click();
  await page.getByRole("radio", { name: "Perempuan" }).check();
  await page.getByPlaceholder("Nama kurier...").fill("Pembuka");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator(".app-root[data-bermain]")).toBeVisible();
  await expect(page.locator("html[data-dunia=siap]")).toHaveCount(1, { timeout: 5000 });
  await expect(page.locator(".muat__isi")).toHaveCount(0);
  await page.waitForTimeout(3000);
  expect(lewat).toEqual([]);
});

test("skrin pembuka dan menu mengikut musim, dan hanya gambar musim itu dimuat turun", async ({ page }) => {
  const gambar = new Set<string>();
  page.on("request", (r) => {
    const nama = /aset\/menu\/([\w-]+\.(?:webp|svg))$/.exec(r.url())?.[1];
    if (nama) gambar.add(nama);
  });
  await page.goto("/?musim=krismas", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-musim", "krismas");
  await expect(page.locator(".menu__jenama p")).toHaveText(/^Selamat (Hari Krismas|Tahun Baharu)$/, {
    timeout: 45_000,
  });
  await expect.poll(() => gambar.size).toBe(2);
  expect(
    [...gambar].every((n) => /^(hias-)?krismas/.test(n)),
    [...gambar].join(" "),
  ).toBe(true);
});
