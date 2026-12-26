/** E2E: Gotong-royong dari permainan solo hingga kiraan pelayan, dan dua kurier dijumlahkan. */
import { type Page, expect, test } from "@playwright/test";

const PELAYAN = process.env.MKS_KEKAL_URL ?? "http://127.0.0.1:8788";
const STOR = "/src/store/gamestate.ts";
const MINGGU = "/src/bersama/hujung-minggu.ts";

const catat = (page: Page, bil: number) =>
  page.evaluate(
    async ([fail, bil]) => {
      const { useGameStateStore } = await import(fail as string);
      useGameStateStore.getState().catatMinggu(bil);
    },
    [STOR, bil] as const,
  );

test("sumbangan dihantar sekali, dijumlahkan dengan kurier lain, dan hadiah bandar dibayar", async ({ page }) => {
  test.setTimeout(120_000);
  const badan: string[] = [];
  page.on("request", (r) => r.url().endsWith("/gotong") && badan.push(r.postData() ?? ""));
  await page.goto("/?acara=gotong&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Gotong");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  await page.getByRole("button", { name: "Langkau tutorial" }).click();
  const minggu = await page.evaluate(
    async (fail) => (await import(fail)).nomborHujungMinggu(Date.now()) as number,
    MINGGU,
  );
  const lain = await page.request.post(`${PELAYAN}/gotong`, {
    headers: { Origin: new URL(page.url()).origin },
    data: { minggu, id: crypto.randomUUID(), jumlah: 26 },
  });
  expect(lain.status()).toBe(200);
  const asas = (await lain.json()) as { jumlah: number; kurier: number };

  const wang = () => page.evaluate(() => window.__mks?.state()?.money ?? 0);
  const sebelum = await wang();
  await catat(page, 4);
  await page.getByRole("button", { name: "Acara", exact: true }).click();
  const panel = page.getByRole("region", { name: "Gotong-royong" }).first();
  await expect(panel).toContainText(`${asas.jumlah + 4} hantaran daripada ${asas.kurier + 1} kurier`);
  await expect.poll(wang).toBe(sebelum + 25);
  await panel.getByRole("button", { name: "Tutup" }).click();

  // Membuka panel semula tidak menghantar sumbangan yang sama sekali lagi.
  const bil = badan.length;
  await page.getByRole("button", { name: "Acara", exact: true }).click();
  await expect(panel).toContainText(`${asas.jumlah + 4} hantaran`);
  expect(badan.length).toBe(bil);
  // Tiada nama atau nombor pemain dalam permintaan.
  for (const b of badan)
    expect(Object.keys(JSON.parse(b)).every((k) => ["minggu", "id", "jumlah"].includes(k))).toBe(true);
  expect(badan.join()).not.toContain("Kurier Gotong");
});
