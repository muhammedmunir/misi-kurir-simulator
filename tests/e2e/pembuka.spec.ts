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

  await expect(page.locator("#mula")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Permainan Baru" })).toBeVisible();
  const gambar = page.locator(".latar img");
  expect(await gambar.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);

  await page.getByRole("button", { name: "Permainan Baru" }).click();
  const helaian = await page.locator(".new-courier").boundingBox();
  const lebar = page.viewportSize()?.width ?? 0;
  expect((helaian?.x ?? 0) + (helaian?.width ?? lebar)).toBeLessThanOrEqual(lebar);
});
