/**
 * E2E Pelan 049 — label nama pemain online dalam landskap telefon (Redmi 9: 823×309) tidak bertindih.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Konfigurasi Playwright utama, projek pixel-7 sahaja; tiada pelayan (`onlineDemo(7)` seperti 047b).
 * Dituntut: sekurang-kurangnya satu label `.online-player-name` kelihatan; setiap label yang kelihatan berada
 * dalam viewport dan tidak bertindih label lain, bar "Bilik online" atau `.nav-hud` (jika kelihatan).
 */
import { type Page, expect, test } from "@playwright/test";

type Api = { onlineDemo(others: number): void; onlineWorld(): { remotes: unknown[] } };
type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.use({ viewport: { width: 823, height: 309 } });

async function visibleBoxes(page: Page, selector: string) {
  const boxes: { box: Box; text: string }[] = [];
  for (const el of await page.locator(selector).all()) {
    if (!(await el.isVisible())) continue;
    const box = await el.boundingBox();
    if (box && box.width > 0 && box.height > 0) boxes.push({ box, text: (await el.textContent()) ?? "" });
  }
  return boxes;
}

test("label nama online dalam landskap: kelihatan, dalam skrin, tidak bertindih bar/panduan/label lain", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "pixel-7", "landskap telefon: projek sentuh sahaja");
  await page.goto("/?touch=1");
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineDemo(7));
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await expect
    .poll(
      async () => (await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineWorld())).remotes.length,
      {
        timeout: 10_000,
      },
    )
    .toBe(7);
  await page.waitForTimeout(1500);

  const labels = await visibleBoxes(page, ".online-player-name");
  expect(labels.length, "sekurang-kurangnya satu label nama kelihatan").toBeGreaterThan(0);
  const blockers = [
    ...(await visibleBoxes(page, ".online-room-bar")).map((b) => ({ ...b, text: "bar Bilik online" })),
    ...(await visibleBoxes(page, ".nav-hud")).map((b) => ({ ...b, text: "panduan arah" })),
  ];
  for (const [i, l] of labels.entries()) {
    expect(l.box.x, `${l.text}: kiri`).toBeGreaterThanOrEqual(0);
    expect(l.box.y, `${l.text}: atas`).toBeGreaterThanOrEqual(0);
    expect(l.box.x + l.box.width, `${l.text}: kanan`).toBeLessThanOrEqual(823 + 0.5);
    expect(l.box.y + l.box.height, `${l.text}: bawah`).toBeLessThanOrEqual(309 + 0.5);
    for (const b of blockers) expect(overlaps(l.box, b.box), `${l.text} × ${b.text}`).toBe(false);
    for (const other of labels.slice(i + 1))
      expect(overlaps(l.box, other.box), `${l.text} × ${other.text}`).toBe(false);
  }
});
