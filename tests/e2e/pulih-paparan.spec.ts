import { type Page, expect, test } from "@playwright/test";

/** Android mematikan proses grafik pelayar apabila pemain membuka aplikasi lain; permainan mesti pulih sendiri. */
const siap = (page: Page) =>
  page.waitForFunction(() => document.documentElement.dataset.dunia === "siap", null, { timeout: 90_000 });
const hilangkan = (page: Page) =>
  page.evaluate(() => {
    const kanvas = document.querySelector<HTMLCanvasElement>("canvas[data-engine]");
    kanvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  });
const keadaan = (page: Page) =>
  page.evaluate(
    "(({ pos, motor, money, cargo, onFoot }) => ({ pos, motor, money, onFoot, cargo: cargo.length }))(window.__mks.state())",
  );

test("paparan 3D yang hilang dipasang semula dengan keadaan yang sama; kegagalan berulang menunjukkan mesej", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Pulih");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await siap(page);
  await page.evaluate("window.__mks.setMoney(321)");
  await page.evaluate("window.__mks.parkAt('zone-delivery-4')");
  await page.waitForTimeout(1500);
  const sebelum = await keadaan(page);

  await hilangkan(page);
  await expect(page.getByText("Memuat bandar")).toBeVisible();
  await siap(page);
  await expect(page.getByText("Paparan 3D terhenti")).toHaveCount(0);
  await expect(page.locator("canvas[data-engine]")).toHaveCount(1);
  expect(await keadaan(page)).toEqual(sebelum);
  await expect(
    page
      .getByRole("button", { name: /^NAIK BASIKAL/ })
      .or(page.getByText("NAIK BASIKAL"))
      .first(),
  ).toBeVisible();

  await hilangkan(page);
  await expect(page.getByRole("alert").filter({ hasText: "Paparan 3D terhenti" })).toBeVisible();
  await page.getByRole("button", { name: "Muat semula permainan" }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeEnabled({ timeout: 90_000 });
});
