import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) =>
  page.evaluate(() => {
    if (!window.__mks) throw new Error("window.__mks tidak tersedia");
    return window.__mks.state();
  });

test("gudang tahap 1: pekerja memuat kereta di petak, dan kurier menunggu sehingga siap", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(240_000);
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Gudang");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  await page.evaluate(async (fail) => {
    const { useGameStateStore: g } = await import(fail);
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    mks.kurierLama(20);
    mks.setMoney(999_999);
    mks.goTo("zone-pickup-1");
    mks.beliKenderaan("hatchback-13");
    mks.gunaKenderaan("hatchback-13");
    g.setState({ player: { ...g.getState().player, gudang: 1 } });
  }, "/src/store/gamestate.ts");

  await expect.poll(async () => (await state(page)).actionLabel).toBe("BUKA GUDANG");
  if (isMobile) await page.getByRole("button", { name: "BUKA GUDANG", exact: true }).tap();
  else await page.keyboard.press("KeyE");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel).toBeVisible();
  // Tahap 1 mengimbas sendiri; tahap yang belum mengimbas menunjukkan butang Imbas dahulu.
  const imbas = panel.getByRole("button", { name: "Imbas", exact: true }).first();
  if (await imbas.isVisible()) await imbas.click();
  await panel.getByRole("button", { name: "Muat", exact: true }).first().click();
  // Telefon melintang menyembunyikan nota panel supaya lebih banyak parsel kelihatan.
  if (!isMobile) await expect(panel.getByText(/pekerja akan memasukkan barang ini ke dalam kereta/)).toBeVisible();
  await panel.getByRole("button", { name: /^Bertolak \(1 parsel\)/ }).click();
  await expect(panel).toHaveCount(0);

  expect(await state(page)).toMatchObject({ phase: "delivering", onFoot: true });
  // Di sebelah kereta, butang naik menunggu pekerja.
  await page.evaluate(() => window.__mks?.goToMotor());
  await expect.poll(async () => (await state(page)).actionLabel).toBe("Pekerja memuat");
  // Masa dunia berjalan lebih perlahan daripada jam dinding dalam pelukis perisian.
  await expect.poll(async () => (await state(page)).actionLabel, { timeout: 110_000 }).toBe("MASUK KERETA");
  expect((await state(page)).cargo).toHaveLength(1);

  // Alamat tutup: pekerja memunggah kereta tanpa disuruh, dan meja menerimanya tanpa menunggu mereka.
  // Kawasan kilang buka 24 jam, jadi parsel rawak ditukar ke kedai yang tutup pukul 8 malam.
  // Pekerja yang memuat tadi dihantar balik serta-merta: dalam pelukis perisian perjalanannya melepasi pukul 9 malam.
  await page.evaluate(
    async ([fail, gudang]) => {
      const { useDeliveryStore: d } = await import(fail);
      (await import(gudang)).muat.rancangan = null;
      const { session } = d.getState();
      const targets = Object.fromEntries(Object.keys(session.targets).map((id) => [id, "zone-delivery-1"]));
      d.setState({ session: { ...session, targets } });
      window.__mks?.setWorldMinutes(20 * 60 + 2);
    },
    ["/src/store/delivery.ts", "/src/warehouse/muat-gudang.ts"],
  );
  await expect.poll(async () => (await state(page)).actionLabel, { timeout: 15_000 }).toBe("Pekerja memunggah");
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page)).actionLabel).toBe("PULANGKAN PARSEL");
  if (isMobile) await page.getByRole("button", { name: "PULANGKAN PARSEL", exact: true }).tap();
  else await page.keyboard.press("KeyE");
  await expect(page.locator(".slip-meja")).toContainText("1 parsel disimpan untuk esok");
  await expect(page.getByRole("dialog")).toContainText("Disimpan untuk esok");
});
