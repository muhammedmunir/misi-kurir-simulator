import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  // Kekalkan nisbah dan tetapan desktop; hanya kurangkan kerja raster SwiftShader.
  if (!isMobile) await page.setViewportSize({ width: 640, height: 360 });
});

const SETS = {
  realistik: { directory: "realistik", file: "courier.glb" },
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
    await expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(0);
    await page.evaluate(() => window.__mks?.goTo("zone-delivery-1"));
    await expect.poll(() => page.evaluate(() => window.__mks?.state().nearbyZoneId)).toBe("zone-delivery-1");
    const info = await page.evaluate(() => window.__mks?.renderInfo());
    console.log(`[alamat ${isMobile ? "pixel-7" : "desktop-chrome"} ${set}] ${JSON.stringify(info)}`);
    expect(info?.calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
    expect(info?.triangles).toBeGreaterThan(2500);
  });
}

test("tanpa parameter watak, permainan memuat kurier Realistik sahaja", async ({ page }) => {
  const courier = page.waitForResponse(
    (r) => r.request().method() === "GET" && r.url().endsWith("/models/realistik/courier.glb"),
  );
  // Pekerja dok dimuat bersama skrin pembuka sejak 0.14.0, jadi pendengar dipasang sebelum laman dibuka.
  const worker = page.waitForResponse(
    (r) => r.url().endsWith("/realistik/dock-worker.glb") && r.request().method() === "GET",
  );
  const otherSets: string[] = [];
  page.on("response", (r) => {
    if (/\/models\/(mini-characters|quaternius|mixamo)\//.test(r.url())) otherSets.push(r.url());
  });
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await expect(page.getByLabel("Gaya watak")).toHaveCount(0);
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Lalai");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  expect((await courier).ok()).toBe(true);
  await expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(0);
  for (const zone of ["zone-pickup-1", ...Array.from({ length: 9 }, (_, i) => `zone-delivery-${i + 1}`)]) {
    await page.evaluate((id) => window.__mks?.goTo(id), zone);
    await expect.poll(() => page.evaluate(() => window.__mks?.state().nearbyZoneId)).toBe(zone);
  }
  for (const id of ["zone-industri-1", "zone-industri-2", "zone-industri-3"]) {
    await page.evaluate((zone) => window.__mks?.preparePallets(zone, 2), id);
    expect((await worker).ok()).toBe(true);
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    const state = await page.evaluate(() => window.__mks?.state());
    expect(state?.activeVehicleId).toBe("lori-kargo");
    expect(state?.cargo.filter((p) => p.pallet)).toHaveLength(2);
  }
  expect(otherSets, "set bukan lalai tidak boleh dimuat").toEqual([]);
});

test("preload hanya memuat set yang dipilih", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/models/")) requested.push(r.url().split("/models/")[1]);
  });
  await page.goto("/?touch=0&watak=quaternius");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurirpreload");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(0);
  console.log(`[preload quaternius] ${JSON.stringify([...new Set(requested)].sort())}`);
  expect(
    requested.filter((u) => u.startsWith("mini-characters/") || u.startsWith("realistik/")),
    "aset Mini dan Realistik tidak boleh dimuat",
  ).toEqual([]);
  expect(
    requested.some((u) => u.startsWith("quaternius/")),
    "aset pilihan mesti dimuat",
  ).toBe(true);
});

test("kegagalan semakan HEAD tidak menukar set lalai", async ({ page }) => {
  const other: string[] = [];
  await page.route("**/models/realistik/*.glb", (route) =>
    route.request().method() === "HEAD" ? route.fulfill({ status: 404 }) : route.continue(),
  );
  page.on("request", (r) => {
    if (/\/models\/(mini-characters|quaternius)\//.test(r.url())) other.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await expect(page.getByPlaceholder("Nama kurier...")).toBeVisible();
  expect(other).toEqual([]);
});
