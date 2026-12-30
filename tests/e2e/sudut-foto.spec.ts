import { expect, test } from "@playwright/test";

/** Sudut bergambar: berdiri di tapak kaki, buka kamera, rakam, dan kiraan sudut naik. */
test("menara jam dirakam dari tempat berdirinya", async ({ page, isMobile }) => {
  await page.goto("/?penguji");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Juru Foto");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-dunia", "siap", { timeout: 60_000 });
  await page.evaluate(() => {
    const mks = (window as unknown as { __mks: { standAt(x: number, z: number, h: number): void } }).__mks;
    mks.standAt(26.6, -7.2, Math.PI);
  });
  if (isMobile) await page.getByRole("button", { name: /AMBIL GAMBAR/ }).click();
  else {
    await expect(page.getByText(/^E\s*Ambil gambar$/)).toBeVisible();
    await page.keyboard.press("e");
  }
  await expect(page.getByRole("button", { name: "Pandang kamera" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ambil gambar", exact: true }).click();
  const siap = page.getByRole("region", { name: "Gambar siap" });
  await expect(siap).toContainText("Menara Jam dirakam: 1 daripada 3 sudut", { timeout: 20_000 });
  await siap.getByRole("button", { name: "Sambung bermain" }).click();
  await expect(siap).toHaveCount(0);
});
