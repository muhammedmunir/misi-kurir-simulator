import { expect, test } from "@playwright/test";

// Playwright melukis dengan SwiftShader, jadi setiap larian ialah peranti tanpa kad grafik.
test("tanpa kad grafik: menu memberi panduan, dan Realistik perlu disahkan dahulu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Pelayar ini tidak memakai kad grafik")).toBeVisible();
  await page.getByRole("button", { name: "Cara membaikinya" }).click();
  const panduan = page.getByRole("dialog", { name: "Hidupkan kad grafik" });
  await panduan.getByLabel("Pelayar").selectOption("firefox");
  await expect(panduan.getByText("about:preferences")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panduan).toBeHidden();

  await page.getByRole("button", { name: "Tetapan" }).click();
  const rupa = page.getByLabel("Rupa dunia");
  await expect(rupa).toHaveValue("auto");
  await rupa.selectOption("baharu");
  const amaran = page.getByRole("dialog", { name: "Guna Realistik pada peranti ini?" });
  await amaran.getByRole("button", { name: "Batal" }).click();
  await expect(rupa).toHaveValue("auto");
  await rupa.selectOption("baharu");
  await amaran.getByRole("button", { name: "Guna juga" }).click();
  await expect(rupa).toHaveValue("baharu");
});
