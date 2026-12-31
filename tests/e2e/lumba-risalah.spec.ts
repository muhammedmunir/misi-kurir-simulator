import { type Page, expect, test } from "@playwright/test";
import type * as Lumba from "../../src/cabaran/lumba";
import type * as Dunia from "../../src/components/3d/player/world-state";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());
type Titik = { x: number; z: number };
const lumba = (page: Page) =>
  page.evaluate(async () => {
    const modul: typeof Lumba = await import("/src/cabaran/lumba.ts" as string);
    const { fasa, peti, siap } = modul.useLumba.getState();
    return { fasa, siap: siap.length, seterusnya: peti.find((p) => !siap.includes(p.id))?.titik ?? null };
  });
const letak = (page: Page, titik: Titik) =>
  page.evaluate(async (t) => {
    const modul: typeof Dunia = await import("/src/components/3d/player/world-state.ts" as string);
    modul.restoreWorld({ pos: t, onFoot: false, motor: { ...t, heading: Math.PI / 2 } });
  }, titik);

test("Lumba Risalah: lima peti surat, balik ke gudang, dan masa disimpan", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(20_000);
  await page.addInitScript(() =>
    localStorage.setItem("mks-tutorial", JSON.stringify({ selesai: true, kekal: true, petua: ["tenaga"] })),
  );
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Pelumba");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  // Lumba dibuka pada Lv.7.
  const butang = page.getByRole("button", { name: "Lumba", exact: true, includeHidden: true });
  await expect(butang).toHaveCount(0);
  await page.evaluate(() => window.__mks?.kurierLama(7));

  await expect(butang).toHaveCount(1);
  if (isMobile && !(await butang.isVisible())) await page.getByRole("button", { name: "Telefon", exact: true }).tap();
  await butang.click();
  const panel = page.getByRole("dialog", { name: "Lumba Risalah" });
  const mula = panel.getByRole("button", { name: "Mula lumba" });
  await expect(mula).toBeInViewport({ ratio: 1 });
  await mula.click();
  await expect.poll(async () => (await lumba(page)).fasa, { timeout: 20_000 }).toBe("lumba");
  await expect(page.getByRole("timer", { name: "Masa lumba" })).toBeVisible();
  const batal = await page.getByRole("button", { name: "Batal", exact: true }).boundingBox();
  expect(batal?.height).toBeGreaterThanOrEqual(44);

  const wang = (await state(page))?.money;
  for (let siap = 0; siap < 5; siap++) {
    const { seterusnya } = await lumba(page);
    if (seterusnya) await letak(page, seterusnya);
    await expect.poll(async () => (await lumba(page)).siap).toBe(siap + 1);
  }
  await expect(page.getByText("Balik ke gudang")).toBeVisible();
  await letak(page, { x: 17, z: 3 });
  await expect(panel).toContainText("Masa terbaik anda hari ini");
  await expect(panel.getByRole("button", { name: "Lumba sekali lagi" })).toBeInViewport({ ratio: 1 });
  await panel.getByRole("button", { name: "Tutup" }).click();
  await expect(panel).toBeHidden();
  expect(await state(page)).toMatchObject({ phase: "idle", cargo: [], money: wang });

  // Masa kekal selepas panel ditutup, dan lumba boleh dibuka semula dari profil.
  await page.getByRole("button", { name: "Profil kurier" }).click();
  await page.getByRole("button", { name: "Lihat lumba hari ini" }).click();
  await panel.getByRole("button", { name: "Lumba sekali lagi" }).click();
  await page.getByRole("button", { name: "Batal", exact: true }).click();
  await expect.poll(async () => (await lumba(page)).fasa).toBe("tiada");
});
