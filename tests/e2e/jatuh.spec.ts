import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 180_000 });

/** Pelan 019: terkena tiang dengan laju menjatuhkan penunggang, kemudian dia bangun dan naik semula sendiri. */
test("basikal terlanggar tiang: jatuh, keadaan merosot, kemudian naik semula tanpa ditekan apa-apa", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);

  await page.evaluate(async () => {
    // Laluan melalui pembolehubah: modul dimuat oleh pelayan dev, bukan oleh TypeScript.
    const muat = (fail: string) => import(/* @vite-ignore */ `/src/components/3d/${fail}.ts`);
    const { worldLamps } = await muat("world-lamps");
    const { restoreWorld } = await muat("player/world-state");
    const { playerMutable } = await muat("player/state");
    const lampu = worldLamps().filter((l: { x: number; z: number }) => Math.abs(l.x) < 60 && Math.abs(l.z) < 60)[3];
    // Dekat, supaya basikal yang meluncur masih melebihi had jatuh (20 km/j) ketika menyentuh tiang.
    const z = lampu.z - 2.5;
    restoreWorld({ pos: { x: lampu.x, z }, onFoot: false, motor: { x: lampu.x, z, heading: 0 } });
    playerMutable.motor.speed = 6.4;
    Object.assign(window, { __pemain: playerMutable });
  });
  const pemain = () =>
    page.evaluate(() => {
      const p = (window as unknown as { __pemain: { jatuh: unknown; onFoot: boolean; transition: unknown } }).__pemain;
      return { jatuh: !!p.jatuh, onFoot: p.onFoot, beralih: !!p.transition };
    });
  await expect.poll(async () => (await pemain()).jatuh, { timeout: 30_000, intervals: [50] }).toBe(true);
  await expect(page.getByText(/^Anda terjatuh: keadaan −\d+%/).first()).toBeVisible();
  await expect.poll(pemain, { timeout: 60_000 }).toEqual({ jatuh: false, onFoot: false, beralih: false });
  expect(errors).toEqual([]);
});
