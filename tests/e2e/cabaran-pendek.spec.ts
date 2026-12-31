import { type Page, expect, test } from "@playwright/test";
import type * as Laluan from "../../src/cabaran/laluan-pendek";
import type * as Pendek from "../../src/cabaran/pendek";
import type * as Dunia from "../../src/components/3d/player/world-state";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const pendek = (page: Page) =>
  page.evaluate(async () => {
    const m: typeof Pendek = await import("/src/cabaran/pendek.ts" as string);
    const { fasa, siap } = m.usePendek.getState();
    return { fasa, siap };
  });
const letakDiHenti = (page: Page, n: number) =>
  page.evaluate(async (i) => {
    const l: typeof Laluan = await import("/src/cabaran/laluan-pendek.ts" as string);
    const d: typeof Dunia = await import("/src/components/3d/player/world-state.ts" as string);
    const { x, z } = l.HENTI[i];
    d.restoreWorld({ pos: { x, z }, onFoot: false, motor: { x, z, heading: 0 } });
  }, n);

test("Cabaran pendek dari menu: lima alamat, keputusan, dan permainan asal dipulangkan", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(20_000);
  await page.addInitScript(() =>
    localStorage.setItem("mks-tutorial", JSON.stringify({ selesai: true, kekal: true, petua: ["tenaga"] })),
  );
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  // Tanpa simpanan tiada permainan untuk disambung, jadi cabaran belum ditawarkan.
  await expect(page.getByRole("button", { name: /Permainan Baru/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Cabaran pendek" })).toHaveCount(0);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Pencabar");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const dulu = await state(page);
  await page.getByRole("button", { name: /^Menu/ }).click();
  await page.getByRole("button", { name: "Cabaran pendek" }).click();

  const panel = page.getByRole("dialog", { name: "Cabaran pendek" });
  const mula = panel.getByRole("button", { name: "Mula Sebelum hujan" });
  await expect(mula).toBeInViewport({ ratio: 1 });
  expect((await mula.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await mula.click();
  await expect.poll(async () => (await pendek(page)).fasa, { timeout: 20_000 }).toBe("main");
  await expect(page.getByRole("timer", { name: "Baki masa cabaran" })).toBeVisible();
  expect((await page.getByRole("button", { name: "Batal", exact: true }).boundingBox())?.height).toBeGreaterThanOrEqual(
    44,
  );
  for (let i = 0; i < 5; i++) {
    await letakDiHenti(page, i);
    await expect.poll(async () => (await pendek(page)).siap).toBe(i + 1);
  }
  const hasil = page.getByRole("dialog", { name: "Sebelum hujan" });
  await expect(hasil).toContainText("Rekod baharu anda");
  await expect(hasil.getByRole("button", { name: "Cuba lagi" })).toBeInViewport({ ratio: 1 });
  await expect(hasil.getByRole("button", { name: "Kongsi hasil" })).toBeVisible();
  await hasil.getByRole("button", { name: "Cabaran lain" }).click();
  await expect(panel).toContainText("Terbaik");
  await panel.getByRole("button", { name: "Tutup" }).click();
  await expect(panel).toBeHidden();
  expect(await state(page)).toMatchObject({ phase: "idle", cargo: [], money: dulu?.money });
  // Skrin sentuh memaparkan butang; desktop memaparkan gesaan kekunci E.
  await expect(
    isMobile ? page.getByRole("button", { name: "NAIK BASIKAL" }) : page.getByText(/^E\s*Naik basikal$/),
  ).toBeVisible();
});
