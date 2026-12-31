import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function mula(page: Page, sentuh: boolean) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "mks-tutorial",
      JSON.stringify({
        selesai: true,
        kekal: true,
        petua: ["tenaga", "van", "lori", "ekspres", "beli", "naik", "servis", "gudang"],
      }),
    );
  });
  await page.goto(`/?touch=${sentuh ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Hadir");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
}

test("kad kehadiran: ganjaran hari keempat diambil sekali sahaja dan tercatat dalam profil", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await mula(page, isMobile);
  await expect(page.getByRole("button", { name: /^Ambil RM/ })).toHaveCount(0);
  await page.evaluate(async (fail) => {
    const { useGameStateStore: g } = await import(fail);
    const s = g.getState();
    g.setState({ career: { ...s.career, hadir: { hari: s.career.hadir.hari - 1, cop: 3 } } });
    document.dispatchEvent(new Event("visibilitychange"));
  }, "/src/store/gamestate.ts");
  const ambil = page.getByRole("button", { name: /^Ambil RM/ });
  await expect(ambil).toBeInViewport({ ratio: 1 });
  expect((await ambil.boundingBox())?.height).toBeGreaterThanOrEqual(isMobile ? 44 : 32);
  const upah = Number((await ambil.innerText()).replace(/[^\d.]/g, ""));
  expect(upah).toBeGreaterThan(0);

  // Kad mengecil sebaik pemain membuat perkara lain, dan butang di bar atas membukanya semula.
  const butang = page.getByRole("button", { name: "Bonus", exact: true });
  const { width, height } = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.mouse.click(width / 2, height * 0.92);
  await expect(ambil).toHaveCount(0);
  await expect(butang).toHaveAttribute("aria-expanded", "false");
  await butang.click();
  await expect(ambil).toBeInViewport({ ratio: 1 });
  const wang = (await state(page))?.money ?? 0;
  await ambil.click();
  await expect(ambil).toHaveCount(0);
  // Kad kekal 2.6 saat supaya upahnya sempat dibaca, dan lebih lama pada mesin yang sarat.
  await expect(butang).toHaveCount(0, { timeout: 15_000 });
  expect((await state(page))?.money).toBe(wang + upah);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(500);
  await expect(ambil).toHaveCount(0);
  await page.getByTitle(/Profil/).click();
  await expect(page.getByRole("list", { name: "4 daripada 7 cop terkumpul" })).toBeVisible();
});

test("panggilan pelanggan: notis, alamat didahulukan dan had masa pada HUD", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  await mula(page, isMobile);
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page))?.actionLabel).toBe("BUKA GUDANG");
  if (isMobile) await page.getByRole("button", { name: "BUKA GUDANG", exact: true }).tap();
  else await page.keyboard.press("KeyE");
  await page.evaluate(
    async ([failPermainan, failSerahan]) => {
      const { useGameStateStore: g } = await import(failPermainan);
      const { useDeliveryStore: d } = await import(failSerahan);
      const s = g.getState();
      g.setState({ player: { ...s.player, successfulDeliveries: 5 } });
      const zon = ["zone-delivery-1", "zone-delivery-6"];
      const ids: string[] = d
        .getState()
        .session.inbound.slice(0, 2)
        .map((p: { id: string }) => p.id);
      const sesi = d.getState().session;
      d.setState({
        session: { ...sesi, targets: { ...sesi.targets, ...Object.fromEntries(ids.map((id, i) => [id, zon[i]])) } },
      });
      for (const id of ids) {
        d.getState().scan(id, Date.now());
        d.getState().load(id, Date.now());
      }
      // Separuh daripada manifest menerima panggilan: pilih nombor yang menerimanya.
      const cincang = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
      const { session } = d.getState();
      let id = session.manifest.id;
      for (let i = 0; cincang(id) % 2; i++) id = `${session.manifest.id}${i}`;
      d.setState({ session: { ...session, manifest: { ...session.manifest, id } } });
      d.getState().dispatch(Date.now());
      d.getState().stowCarry(Date.now());
    },
    ["/src/store/gamestate.ts", "/src/store/delivery.ts"],
  );
  const notis = page.locator(".notis--waktu").filter({ hasText: "menelefon" });
  await expect(notis).toBeVisible({ timeout: 40_000 });
  await expect(notis).toContainText(/Boleh sampai sebelum \d\d:\d\d.*Bonus RM\d+/);
  await expect(page.locator(".hud-bottom__panggilan")).toHaveText(/^Sebelum \d\d:\d\d · bonus RM\d+\.\d\d$/);
});
