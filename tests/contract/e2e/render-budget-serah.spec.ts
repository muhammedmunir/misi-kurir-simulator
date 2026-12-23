/**
 * E2E kontrak Pelan 028 — bajet draw call semasa panel serah terima terbuka.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Pakej 027 mencatat 120 draw call pada desktop semasa serah terima di zone-delivery-9 (had 110).
 * render-budget.spec.ts hanya mengukur mula/gudang/alamat, jadi kamera serah terima terlepas.
 * Ujian ini memuat 3 paket melalui UI sebenar, membuka serah terima di setiap alamat dan mengukur
 * selepas kamera sinematik tiba.
 *
 * Ujian kedua: paket dirawak, jadi alamat tertentu (contohnya zone-delivery-9) mungkin tidak terkena.
 * API dev `__mks.previewHandover(zoneId)` (dibina C9, Pelan 028) membuka serah terima SEBENAR
 * (panel, kamera, penerima) di mana-mana alamat dengan paket sementara, supaya kesemua 9 alamat diukur.
 * Panel ditutup melalui butang "Batal" sebenar.
 *
 * Pindaan perancang (Pelan 036): permainan baharu bermula dengan basikal (12 L / 10 kg). Tiga paket rawak
 * (2–6 L, 0.5–5 kg) boleh melebihi had itu, jadi `__mks.prepareBicycleCargo()` menetapkan saiz setiap paket
 * dalam inbound kepada 3 L / 2 kg (tiga paket = 9 L / 6 kg). Alamat, id dan nombor penjejakan kekal.
 * Had muatan produksi TIDAK diubah. Imbas, muat dan berangkat kekal melalui UI sebenar, dan had draw call kekal.
 */
import { type Page, expect, test } from "@playwright/test";

type RenderInfo = { calls: number; triangles: number } | null;
type MksState = {
  phase: string;
  activeVehicleId: string;
  nearbyZoneId: string | null;
  actionLabel: string;
  cargo: { id: string; target: string }[];
};
type Api = {
  renderInfo(): RenderInfo;
  goTo(z: string): void;
  state(): MksState;
  setNextCustomer(m: string): void;
  previewHandover(zoneId: string): void;
  prepareBicycleCargo(): void;
};

const BUDGET: Record<string, number> = { "desktop-chrome": 110, "pixel-7": 80 };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.state());
const renderInfo = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.renderInfo());

async function action(page: Page, isMobile: boolean, label: string) {
  await expect.poll(async () => (await state(page)).actionLabel, { timeout: 5000 }).toBe(label);
  if (isMobile) await page.getByRole("button", { name: label, exact: true }).click();
  else await page.keyboard.press("KeyE");
}

async function goTo(page: Page, zone: string) {
  await page.evaluate((z) => (window as unknown as { __mks: Api }).__mks.goTo(z), zone);
  await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 5000 }).toBe(zone);
}

test("bajet draw call: panel serah terima terbuka di setiap alamat yang dimuat", async ({
  page,
  isMobile,
}, testInfo) => {
  const budget = BUDGET[testInfo.project.name];
  expect(budget).toBeDefined();
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Bajet Serah");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);

  await goTo(page, "zone-pickup-1");
  expect((await state(page)).activeVehicleId).toBe("basikal");
  await action(page, isMobile, "BUKA GUDANG");
  await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.prepareBicycleCargo());
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
    await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  }
  await page.getByRole("button", { name: "Bertolak (3 parsel)" }).click();
  await expect.poll(async () => (await state(page)).phase).toBe("delivering");

  // Tiga alamat paling berat, yang paling berat dengan muatan penuh; alamat rawak menyembunyikan lebihan bajet (054a).
  await page.evaluate(
    async (zones) => {
      const path = "/src/store/delivery.ts";
      const { useDeliveryStore } = await import(/* @vite-ignore */ path);
      const { session } = useDeliveryStore.getState();
      const targets = { ...session.targets };
      session.cargo.forEach((packet: { id: string }, i: number) => {
        targets[packet.id] = zones[i];
      });
      useDeliveryStore.setState({ session: { ...session, targets } });
    },
    ["zone-delivery-6", "zone-delivery-9", "zone-delivery-5"],
  );

  const cargo = (await state(page)).cargo;
  const results: Record<string, RenderInfo> = {};
  for (const p of cargo) {
    await goTo(page, p.target);
    await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.setNextCustomer("home"));
    await action(page, isMobile, "SERAH PARSEL");
    const absent = page.getByRole("button", { name: "Penerima tiada" });
    await expect(absent).toBeVisible();
    await page.waitForTimeout(1500); // kamera serah terima tiba
    results[`${p.target}/${p.id}`] = await renderInfo(page);
    await absent.click();
    await expect(absent).toHaveCount(0);
  }

  console.log(`[render-budget-serah ${testInfo.project.name}]`, JSON.stringify(results));
  expect(Object.keys(results)).toHaveLength(3);
  for (const [where, r] of Object.entries(results)) {
    expect(r?.calls ?? Number.POSITIVE_INFINITY, `${where}: draw call ≤ ${budget}`).toBeLessThanOrEqual(budget);
    expect(r?.triangles ?? 0, `${where}: segi tiga`).toBeGreaterThan(2500);
  }
});

test("bajet draw call: serah terima di kesemua 9 alamat (previewHandover)", async ({ page }, testInfo) => {
  const budget = BUDGET[testInfo.project.name];
  await page.goto(testInfo.project.name === "pixel-7" ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Bajet Serah 9");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);

  await expect.poll(() => renderInfo(page), { message: "bingkai pertama", timeout: 60_000 }).not.toBeNull();

  const results: Record<string, RenderInfo> = {};
  for (let i = 1; i <= 9; i++) {
    const zone = `zone-delivery-${i}`;
    await goTo(page, zone);
    await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.setNextCustomer("home"));
    await page.evaluate((z) => (window as unknown as { __mks: Api }).__mks.previewHandover(z), zone);
    const cancel = page.getByRole("button", { name: "Batal", exact: true });
    await expect(cancel, zone).toBeVisible();
    await page.waitForTimeout(1500);
    results[zone] = await renderInfo(page);
    await cancel.click();
    await expect(cancel).toHaveCount(0);
  }

  console.log(`[render-budget-serah-9 ${testInfo.project.name}]`, JSON.stringify(results));
  for (const [where, r] of Object.entries(results)) {
    expect(r?.calls ?? Number.POSITIVE_INFINITY, `${where}: draw call ≤ ${budget}`).toBeLessThanOrEqual(budget);
    expect(r?.triangles ?? 0, `${where}: segi tiga`).toBeGreaterThan(2500);
  }
});
