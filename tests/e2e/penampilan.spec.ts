/** Pelan 027 A: rupa yang dipilih kelihatan dalam pratonton, sampai ke dunia dan kekal selepas muat semula. */
import { type Page, expect, test } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const pilih = (page: Page, kumpulan: string, nama: string) =>
  page
    .getByRole("radiogroup", { name: kumpulan })
    .getByRole("radio", { name: nama, exact: true })
    .check({ force: true });
const kod = (page: Page) =>
  page.evaluate(async () => {
    const src = "/src/store/gamestate.ts";
    const { useGameStateStore } = await import(/* @vite-ignore */ src);
    return useGameStateStore.getState().player?.look as string | undefined;
  });

test("tudung, warna, kulit dan cermin mata kekal dari pratonton hingga selepas muat semula", async ({
  page,
  isMobile,
}) => {
  const ralat: string[] = [];
  page.on("pageerror", (e) => ralat.push(e.message));
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await pilih(page, "Watak", "Perempuan");
  await pilih(page, "Warna seragam", "Hijau");
  await pilih(page, "Warna kulit", "Coklat");
  await tab(page, "Rambut").click();
  await pilih(page, "Gaya rambut", "Tudung");
  await pilih(page, "Warna tudung", "Krim");
  await tab(page, "Muka").click();
  await expect(page.getByRole("radiogroup", { name: "Misai dan janggut" })).toHaveCount(0);
  await pilih(page, "Cermin mata", "Pakai cermin mata");
  // Rupa realistik menunjukkan kurier di pentas menu, bukan dalam pratonton.
  if (await page.locator(".courier-preview").count())
    await expect(
      page.getByRole("img", { name: "perempuan, seragam hijau, tudung krim, bercermin mata" }),
    ).toBeVisible();
  await page.getByPlaceholder("Nama kurier...").fill("Aina");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("[data-bermain]")).toHaveCount(1, { timeout: 60_000 });
  expect(await kod(page)).toBe("perempuan-hijau-35101");
  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect.poll(() => kod(page), { timeout: 30_000 }).toBe("perempuan-hijau-35101");
  expect(ralat).toEqual([]);
});

test("tab dan pilihan boleh dikendalikan dengan papan kekunci; sasaran sentuh cukup besar", async ({
  page,
  isMobile,
}) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await tab(page, "Badan").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Rambut")).toBeFocused();
  await expect(tab(page, "Rambut")).toHaveAttribute("aria-selected", "true");
  await page.getByRole("radio", { name: "Kemas" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Cepak" })).toBeChecked();
  for (const nama of ["Badan", "Rambut", "Muka"]) {
    await tab(page, nama).click();
    const kecil = await page
      .locator(".look-picker :is(button, .look-choice)")
      .evaluateAll((el) =>
        el
          .map((e) => ({ teks: e.textContent, ...e.getBoundingClientRect().toJSON() }))
          .filter(({ width, height }) => width < 43.9 || height < 43.9),
      );
    expect(kecil, nama).toEqual([]);
    await expect(page.getByRole("button", { name: "Mula Misi" }), nama).toBeInViewport({ ratio: 1 });
  }
});

test("menukar rupa tanpa memuat semula: penunggang kekal di atas kenderaan", async ({ page, isMobile }) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Tukar");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("[data-bermain]")).toHaveCount(1, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__mks?.prepareVehicleRoute("jalan");
    window.__mks?.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect.poll(() => page.evaluate(() => window.__mks?.state().onFoot), { timeout: 30_000 }).toBe(false);
  await page.evaluate(() => window.__mks?.finishMotorTransition());
  const jarak = () => page.evaluate(() => window.__mks?.riderGap() ?? 999);
  await expect.poll(jarak).toBeLessThan(2);
  for (const look of ["perempuan-merah-35101", "lelaki-hijau"]) {
    await page.evaluate(async (look) => {
      const src = "/src/store/gamestate.ts";
      const { useGameStateStore } = await import(/* @vite-ignore */ src);
      useGameStateStore.setState((s: { player: object }) => ({ player: { ...s.player, look } }));
    }, look);
    // Model baharu dipasang di latar; pose lama memerlukan beberapa bingkai untuk tersasar.
    await page.waitForTimeout(2000);
    expect(await jarak(), look).toBeLessThan(2);
  }
});
