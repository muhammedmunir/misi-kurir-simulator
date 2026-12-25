import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type * as Stor from "../../src/store/gamestate";

test("Kongsi hasil membuka menu kongsi dengan gambar, dan memuat turun gambar jika menu itu tiada", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    // Mula-mula menu kongsi ada; ujian mematikannya kemudian.
    Object.assign(window, { adaMenu: true, dikongsi: [] });
    const w = window as unknown as { adaMenu: boolean; dikongsi: unknown[] };
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => w.adaMenu });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (d: ShareData) => {
        const f = d.files?.[0];
        w.dikongsi.push({
          teks: d.text,
          nama: f?.name,
          jenis: f?.type,
          saiz: f?.size,
          sah: navigator.userActivation.isActive,
        });
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Aisyah");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  await page.evaluate(async () => {
    const modul: typeof Stor = await import("/src/store/gamestate.ts" as string);
    modul.useGameStateStore.setState((s) => ({ career: { ...s.career, today: 14, earned: 128.5 } }));
    window.__mks?.setWorldMinutes(21 * 60);
  });
  const kad = page.getByRole("dialog", { name: "Kerja hari 1 selesai" });
  const butang = kad.getByRole("button", { name: "Kongsi hasil" });
  await expect(butang).toBeEnabled({ timeout: 20_000 });

  await butang.click();
  await expect(kad.getByText("Gambar dikongsi")).toBeVisible();
  const [kiriman] = await page.evaluate(
    () =>
      (window as unknown as { dikongsi: { teks: string; nama: string; jenis: string; saiz: number; sah: boolean }[] })
        .dikongsi,
  );
  expect(kiriman).toMatchObject({ nama: "hasil-hari-1.jpg", jenis: "image/jpeg", sah: true });
  expect(kiriman.teks).toBe("Hari 1 dalam Misi Kurir: 14 parsel, RM128.50");
  expect(kiriman.saiz).toBeGreaterThan(20_000);

  await page.evaluate(() => Object.assign(window, { adaMenu: false }));
  const [muatTurun] = await Promise.all([page.waitForEvent("download"), butang.click()]);
  expect(muatTurun.suggestedFilename()).toBe("hasil-hari-1.jpg");
  const isi = await readFile(await muatTurun.path());
  expect([...isi.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  await expect(kad.getByText("Gambar disimpan dalam muat turun")).toBeVisible();
});
