import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  // Kekalkan nisbah dan tetapan desktop; hanya kurangkan kerja raster SwiftShader.
  if (!isMobile) await page.setViewportSize({ width: 640, height: 360 });
});

// Pelan 038b: Mini Characters ialah set lalai. Kurier = character-worker.glb; penerima
// memakai character-female-a.glb dan character-male-a.glb.
const SETS = {
  mini: { directory: "mini-characters", file: "character-worker.glb" },
  quaternius: { directory: "quaternius", file: "courier.glb" },
  asal: { directory: "mixamo", file: "courier.glb" },
} as const;

for (const set of Object.keys(SETS) as (keyof typeof SETS)[]) {
  test(`watak ${set}: model dimuat dan alamat dalam bajet render`, async ({ page, isMobile }) => {
    const { directory, file } = SETS[set];
    const model = page.waitForResponse((r) => r.url().endsWith(`/models/${directory}/${file}`));
    await page.goto(`/?touch=${isMobile ? 1 : 0}&watak=${set}`);
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    expect((await model).ok()).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0)).toBeGreaterThan(0);
    await page.evaluate(() => window.__mks?.goTo("zone-delivery-1"));
    await expect.poll(() => page.evaluate(() => window.__mks?.state().nearbyZoneId)).toBe("zone-delivery-1");
    const info = await page.evaluate(() => window.__mks?.renderInfo());
    console.log(`[alamat ${isMobile ? "pixel-7" : "desktop-chrome"} ${set}] ${JSON.stringify(info)}`);
    expect(info?.calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
    expect(info?.triangles).toBeGreaterThan(2500);
  });
}

// Pelan 038b: tanpa parameter URL, permainan mesti memuat aset Mini — dan bukan Quaternius.
test("tanpa parameter URL: lalai memuat Mini, bukan Quaternius", async ({ page }) => {
  const mini = page.waitForResponse((r) => r.url().endsWith("/models/mini-characters/character-worker.glb"));
  const quaternius: string[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/models/quaternius/")) quaternius.push(r.url());
  });
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Lalai");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  expect((await mini).ok()).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0)).toBeGreaterThan(0);
  expect(quaternius, "set bukan lalai tidak boleh dimuat").toEqual([]);
});

// Preload mesti ikut set yang dipilih, bukan DEFAULT_CHARACTER_SET: ?watak=quaternius tidak boleh
// menarik 3 GLB Mini yang tidak akan dipaparkan.
test("preload hanya memuat set yang dipilih", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/models/")) requested.push(r.url().split("/models/")[1]);
  });
  await page.goto("/?touch=0&watak=quaternius");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurirpreload");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect.poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0)).toBeGreaterThan(0);
  console.log(`[preload quaternius] ${JSON.stringify([...new Set(requested)].sort())}`);
  expect(
    requested.filter((u) => u.startsWith("mini-characters/")),
    "aset lalai tidak boleh dimuat",
  ).toEqual([]);
  expect(
    requested.some((u) => u.startsWith("quaternius/")),
    "aset pilihan mesti dimuat",
  ).toBe(true);
});
