import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function mula(page: Page) {
  await page.goto("/?touch=1", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
    .toBeGreaterThan(0);
}

/** Kenderaan aktif dalam keadaan yang diberi, kurier di sebelahnya, tiga serahan sudah siap. */
const sediakan = (
  page: Page,
  id: string,
  ubah: { condition?: number; fuel?: number },
  wang: number,
  x: number,
  z: number,
) =>
  page.evaluate(
    ({ id, ubah, wang, x, z }) => {
      const mks = window.__mks;
      if (!mks) throw new Error("API ujian tiada");
      mks.kurierLama(10);
      mks.setMoney(90_000);
      mks.setWorldMinutes(600);
      if (id !== "basikal") mks.beliKenderaan(id);
      mks.goTo("zone-pickup-1");
      mks.gunaKenderaan(id);
      mks.clearLane();
      mks.setMoney(wang);
      mks.hauskanKenderaan(ubah);
      mks.letakKenderaan(x, z, 0);
    },
    { id, ubah, wang, x, z },
  );

async function tindakan(page: Page, label: string | RegExp) {
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toMatch(label);
  await page.keyboard.press("KeyE");
}

test("motor rosak didorong ke bengkel Raju lalu diservis", async ({ page }) => {
  test.setTimeout(180_000);
  await mula(page);
  await sediakan(page, "kapcai-110", { condition: 5 }, 900, 62.8, -34);
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /Dorong sendiri/ }).click();
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toMatch(/^LEPASKAN /);

  const awal = (await state(page))?.motor;
  await page.keyboard.down("KeyW");
  await expect
    .poll(async () => ((await state(page))?.motor.z ?? 0) - (awal?.z ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(3);
  const tengah = await state(page);
  expect(tengah?.onFoot, "kurier berjalan, bukan menunggang").toBe(true);
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 90_000 }).toBe("BUKA BENGKEL");
  await page.keyboard.up("KeyW");
  await tindakan(page, /^BUKA BENGKEL$/);
  const servis = page.getByRole("button", { name: /^Servis/ });
  await servis.click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__mks?.store.getState().vehicles.find((v) => v.id === "kapcai-110")?.condition),
    )
    .toBe(100);
});

test("kereta rosak ditunda Raju, dan dibaiki percuma apabila wang habis", async ({ page }) => {
  test.setTimeout(180_000);
  await mula(page);
  await sediakan(page, "hatchback-13", { condition: 5 }, 3, 62.8, -60);
  await tindakan(page, /^MINTA BANTUAN$/);
  await expect(page.getByRole("button", { name: /Dorong sendiri/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Panggil Raju/ }).click();
  await expect(page.getByText(/^Raju menunda /)).toBeVisible();
  const tolong = page.getByRole("button", { name: /Minta Raju tolong dulu/ });
  await expect(tolong).toBeVisible({ timeout: 15_000 });
  await expect(tolong).toBeInViewport();
  await tolong.click();
  expect(
    await page.evaluate(() => {
      const s = window.__mks?.store.getState();
      return [s?.player?.money, s?.vehicles.find((v) => v.id === "hatchback-13")?.condition];
    }),
  ).toEqual([3, 20]);
});

test("bateri habis: dorong ke stesen, petrol habis: Raju menghantar", async ({ page }) => {
  test.setTimeout(180_000);
  await mula(page);
  await sediakan(page, "gen-2-matic", { fuel: 0 }, 100, -20, -8);
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /Dorong sendiri/ }).click();
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 90_000 }).toMatch(/BATERI$/);
  await page.keyboard.up("KeyW");

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
    .toBeGreaterThan(0);
  await sediakan(page, "kapcai-110", { fuel: 0 }, 100, 62.8, -60);
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /Minta Raju hantar petrol/ }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__mks?.store.getState().vehicles.find((v) => v.id === "kapcai-110")?.fuel ?? 0),
    )
    .toBeGreaterThan(1);
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toMatch(/^NAIK /);
});
