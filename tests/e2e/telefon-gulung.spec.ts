/**
 * Telefon dalam permainan mesti boleh digulung dengan jari. Dahulu setiap senarai menjadi kotak gulung sendiri di dalam
 * panel yang juga bergulung, jadi seretan jari pada senarai Pengedar langsung tidak menggerakkan apa-apa.
 */
import { type Page, expect, test } from "@playwright/test";

test.beforeEach(({ hasTouch }) => test.skip(!hasTouch, "seretan jari hanya pada telefon"));

async function bukaGudang(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Ujian Gulung");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.waitForFunction(() => "__mks" in window && !!document.querySelector("[data-bermain]"));
  await page.evaluate(() => (window as unknown as { __mks: { goTo(z: string): void } }).__mks.goTo("zone-pickup-1"));
  await page.getByRole("button", { name: "BUKA GUDANG", exact: true }).click();
  return page.getByRole("region", { name: "Gudang: meja isihan" });
}

async function seret(page: Page, x: number, y: number, naik: number) {
  const cdp = await page.context().newCDPSession(page);
  const titik = (ny: number) => [{ x, y: ny }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: titik(y) });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: titik(y - (naik * i) / 10) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("seretan jari menggulung senarai Pengedar, dan butang Tutup kekal kelihatan", async ({ page }) => {
  const panel = await bukaGudang(page);
  await panel.getByRole("button", { name: "Pengedar", exact: true }).click();
  const isi = panel.locator(".wh-isi");
  await expect(isi).toBeVisible();

  const bersarang = await isi.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("*")]
      .filter((n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1)
      .map((n) => n.className),
  );
  expect(bersarang, "kotak gulung di dalam kotak gulung").toEqual([]);

  await page.waitForTimeout(600);
  const kotak = await isi.boundingBox();
  if (!kotak) throw new Error("panel tidak dilukis");
  await seret(page, kotak.x + kotak.width * 0.4, kotak.y + kotak.height * 0.85, kotak.height * 0.6);
  await expect.poll(() => isi.evaluate((el) => el.scrollTop)).toBeGreaterThan(kotak.height * 0.4);

  const tutup = await panel.getByRole("button", { name: "Tutup", exact: true }).boundingBox();
  expect(tutup?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
