/**
 * E2E Pelan 047b — dunia online dengan 7 pemain lain palsu (tanpa pelayan), bajet draw call dan LOD.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Berjalan dalam konfigurasi Playwright utama (tempatan, kedua-dua profil): tiada Worker diperlukan.
 * API ujian dev yang dituntut (`window.__mks`, `src/dev/test-api.ts`):
 * - `onlineDemo(others: number): void` — masuk dunia online (kenderaan E-Skuter Gen-2) tanpa rangkaian,
 *   dengan `others` pemain palsu bernama "Demo 1".."Demo N" yang dihantar melalui laluan `snap` sama seperti
 *   pelayan (bukan komponen berasingan). Susunan untuk 7: Demo 1–3 dalam 40 m dari ONLINE_SPAWN,
 *   Demo 4–7 antara 40 m dan 150 m. Pemain palsu terus menghantar snap (≥ 1 Hz) supaya tidak pudar.
 * - `onlineWorld(): { active: boolean; remotes: { id: string; name: string; x: number; z: number;
 *   vk: string; lod: "penuh" | "penanda"; label: boolean; opacity: number }[] }`.
 * - `renderInfo()` sedia ada.
 * UI dunia online: `region` bernama "Bilik online" dengan butang "Keluar ke lobi"; tiada wang ("RM…")
 * dipaparkan; label nama sebagai teks DOM untuk ≤ 3 pemain terdekat sahaja.
 */
import { type Page, expect, test } from "@playwright/test";

type Remote = { id: string; name: string; x: number; z: number; vk: string; lod: string; label: boolean };
type Api = {
  onlineDemo(others: number): void;
  onlineWorld(): { active: boolean; remotes: Remote[] };
  renderInfo(): { calls: number; triangles: number } | null;
};
const world = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineWorld());
const info = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.renderInfo());

const BUDGET: Record<string, number> = { "desktop-chrome": 110, "pixel-7": 80 };

test("7 pemain lain: ≤ 3 penuh + penanda, nama 3 terdekat, bajet draw call, tiada wang", async ({ page }, testInfo) => {
  const budget = BUDGET[testInfo.project.name];
  expect(budget, `bajet untuk projek ${testInfo.project.name}`).toBeDefined();
  await page.goto(testInfo.project.name === "pixel-7" ? "/?touch=1" : "/");
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineDemo(7));

  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  const bar = page.getByRole("region", { name: "Bilik online" });
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("button", { name: "Keluar ke lobi" })).toBeVisible();

  // Satu bacaan disemak sekali gus: halaman yang tersekat 4 s di bawah beban meluputkan pemain sehingga snap seterusnya.
  await expect(async () => {
    const w = await world(page);
    expect(w.remotes).toHaveLength(7);
    expect(w.active).toBe(true);
    const byName = new Map(w.remotes.map((r) => [r.name, r]));
    for (const n of [1, 2, 3])
      expect(byName.get(`Demo ${n}`), `Demo ${n}`).toMatchObject({ lod: "penuh", label: true });
    for (const n of [4, 5, 6, 7])
      expect(byName.get(`Demo ${n}`), `Demo ${n}`).toMatchObject({ lod: "penanda", label: false });
  }).toPass({ timeout: 15_000 });

  // Sebelum skrin pembuka hilang, kamera belum berada di belakang pemain, jadi nama belum mempunyai tempat pada skrin.
  await expect(page.locator('html[data-dunia="siap"]')).toBeAttached({ timeout: 30_000 });
  for (const n of [1, 2, 3]) await expect(page.getByText(`Demo ${n}`, { exact: true })).toBeVisible();
  for (const n of [4, 5, 6, 7]) await expect(page.getByText(`Demo ${n}`, { exact: true })).toHaveCount(0);
  await expect(page.getByText(/RM\s?\d/)).toHaveCount(0);

  await expect.poll(async () => (await info(page))?.calls ?? 0, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  const r = await info(page);
  console.log(`[bandar-online ${testInfo.project.name}]`, JSON.stringify(r));
  expect(r?.calls ?? Number.POSITIVE_INFINITY, `draw call ≤ ${budget}`).toBeLessThanOrEqual(budget);
  expect(r?.triangles ?? 0, "geometri bandar masih dilukis").toBeGreaterThan(2500);

  await bar.getByRole("button", { name: "Keluar ke lobi" }).click();
  await expect(page.getByRole("region", { name: "Main bersama" })).toBeVisible();
  expect((await world(page)).active).toBe(false);
});
