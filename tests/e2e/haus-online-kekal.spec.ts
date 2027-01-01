/**
 * Keadaan, minyak dan bateri ialah milik akaun (Pelan 032 langkah 6): kenderaan yang haus dalam permainan solo masuk
 * ke bilik dalam keadaan yang sama, dibaiki di sana dengan wang akaun, dan kembali ke solo selepas itu.
 */
import { type Browser, type Page, expect, test } from "@playwright/test";

const KAPCAI = "kapcai-110";
const stor = (page: Page) =>
  page.evaluate((id) => {
    const { player, vehicles } = window.__mks?.store.getState() ?? {};
    const v = vehicles?.find((k) => k.id === id);
    return { wang: player?.money ?? 0, keadaan: v?.condition ?? -1, minyak: v?.fuel ?? -1 };
  }, KAPCAI);
const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const siap = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 }).toBe("siap");

async function halaman(browser: Browser) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 860, height: 480 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const ralat: string[] = [];
  page.on("pageerror", (e) => ralat.push(e.message));
  return { page, context, ralat };
}

async function tindakan(page: Page, label: string | RegExp) {
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 20_000 }).toMatch(label);
  await page.keyboard.press("KeyE");
}

/** Kurier Lv.20 dengan kenderaan `ids`; yang terakhir aktif dan dalam keadaan yang diberi. */
async function mulaSolo(page: Page, ids: string[], ubah: { condition?: number; fuel?: number }) {
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Ali Haus");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  await siap(page);
  await page.evaluate(
    ({ ids, ubah }) => {
      const mks = window.__mks;
      mks?.kurierLama(20);
      mks?.setMoney(5_000);
      mks?.goTo("zone-pickup-1");
      for (const id of ids) {
        mks?.beliKenderaan(id);
        mks?.gunaKenderaan(id);
        mks?.hauskanKenderaan(ubah);
      }
    },
    { ids, ubah },
  );
}

/** Menunggang ke titik itu pada laju yang diterima pelayan, kemudian turun di sebelah motor. */
async function tunggang(page: Page, titik: [number, number][]) {
  for (const [x, z] of titik) {
    await page.evaluate(
      async ({ x, z }) => {
        const { restoreWorld } = await import("/src/components/3d/player/world-state.ts" as string);
        restoreWorld({ pos: { x, z }, onFoot: false, motor: { x, z, heading: 0 } });
      },
      { x, z },
    );
    await page.waitForTimeout(2_200);
  }
  const [x, z] = titik[titik.length - 1];
  const s = await state(page);
  expect(Math.hypot((s?.motor.x ?? 0) - x, (s?.motor.z ?? 0) - z), "pelayan menerima kedudukan").toBeLessThan(4);
}

test("kenderaan solo yang haus dibaiki dalam bilik dan kembali ke solo", async ({ browser }) => {
  test.setTimeout(300_000);
  const ali = await halaman(browser);
  const { page } = ali;
  await mulaSolo(page, [KAPCAI], { condition: 40, fuel: 1 });
  const solo = await stor(page);
  expect(solo.keadaan).toBe(40);
  await page.getByRole("button", { name: "Menu", exact: true }).click();

  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByLabel("Nama samaran").fill("Ali");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await page.getByRole("radio", { name: /Kapcai/ }).check({ timeout: 20_000 });
  const kod = (await page.locator(".online-lobby__invite code").textContent())?.trim() ?? "";

  const siti = await halaman(browser);
  await siti.page.goto("/?touch=0");
  await siti.page.getByRole("button", { name: /Main bersama/ }).click();
  await siti.page.getByLabel("Nama samaran").fill("Siti");
  await siti.page.getByLabel(/Kod bilik/).fill(kod);
  await siti.page.getByRole("button", { name: "Sertai", exact: true }).click();
  await siti.page.getByRole("button", { name: "Masuk bandar" }).click({ timeout: 20_000 });
  await page.getByRole("button", { name: "Masuk bandar" }).click();
  await siap(page);
  await siap(siti.page);

  const masuk = await stor(page);
  expect(masuk.keadaan, "keadaan solo dibawa masuk").toBe(40);
  expect(masuk.minyak).toBeCloseTo(1, 1);
  expect(masuk.wang).toBeCloseTo(solo.wang, 2);

  // Rosak di dalam bilik: Raju menunda, pelayan memindahkan Ali, dan Siti melihatnya di bengkel.
  await page.evaluate(() => {
    window.__mks?.hauskanKenderaan({ condition: 5 });
    window.__mks?.goToMotor();
  });
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /^Panggil Raju/ }).click();
  const servis = page.getByRole("button", { name: /^Servis/ });
  await expect(servis).toBeVisible({ timeout: 20_000 });
  const ditunda = await stor(page);
  expect(solo.wang - ditunda.wang, "tundaan motor RM10").toBeCloseTo(10, 2);
  await expect
    .poll(
      () =>
        siti.page.evaluate(() =>
          window.__mks?.onlineWorld().remotes.some(({ x, z }) => Math.hypot(x - 60, z + 11) < 12),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);

  await servis.click();
  await expect.poll(async () => (await stor(page)).keadaan).toBe(100);
  await expect.poll(async () => (await stor(page)).wang).toBeCloseTo(ditunda.wang - 31, 0);
  const diservis = await stor(page);
  await expect(page.locator(".online-room-bar .hud-top__balance")).toContainText(
    diservis.wang.toLocaleString("en-MY", { minimumFractionDigits: 2 }),
  );
  await page.getByRole("button", { name: "Tutup" }).click();

  await page.evaluate(() => {
    window.__mks?.hauskanKenderaan({ fuel: 0 });
    window.__mks?.letakKenderaan(44, 3, Math.PI / 2);
  });
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /petrol/i }).click();
  await expect.poll(async () => (await stor(page)).minyak).toBeGreaterThan(1.5);
  await expect.poll(async () => (await stor(page)).wang).toBeLessThan(diservis.wang);
  await page.waitForTimeout(1_500);
  const akhir = await stor(page);

  await page.getByRole("button", { name: "Keluar ke lobi" }).click();
  await page.getByRole("button", { name: "Keluar bilik" }).click();
  await page.getByRole("button", { name: "Kembali" }).click();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await siap(page);
  await expect.poll(async () => (await stor(page)).keadaan).toBeCloseTo(akhir.keadaan, 1);
  const pulang = await stor(page);
  expect(pulang.minyak).toBeCloseTo(akhir.minyak, 1);
  expect(pulang.wang).toBeCloseTo(akhir.wang, 2);
  expect([...ali.ralat, ...siti.ralat]).toEqual([]);
  await ali.context.close();
  await siti.context.close();
});

test("pam, tukar bateri dan stesen cas dibayar daripada wang akaun di dalam bilik", async ({ browser }) => {
  test.setTimeout(300_000);
  const ali = await halaman(browser);
  const { page } = ali;
  await mulaSolo(page, [KAPCAI, "gen-2-matic"], { fuel: 0.6 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByLabel("Nama samaran").fill("Ali");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await page.getByRole("radio", { name: /Kapcai/ }).check({ timeout: 20_000 });
  await page.getByRole("button", { name: "Masuk bandar" }).click();
  await siap(page);

  const dompet = () =>
    page.evaluate(async () => {
      const { useOnline } = await import("/src/lib/online-client.ts" as string);
      const { wallet, profil } = useOnline.getState();
      return { wang: wallet?.money as number, haus: profil?.haus as Record<string, number[]> };
    });
  const awal = await dompet();
  await tunggang(page, [
    [-10, -40],
    [-20, -86],
    [-20, -132],
  ]);
  await page.evaluate(() => window.__mks?.parkAtPump());
  await tindakan(page, /^ISI MINYAK/);
  await page.getByRole("button", { name: /^Isi minyak/ }).click();
  await expect.poll(async () => (await dompet()).haus[KAPCAI][1], { timeout: 30_000 }).toBe(1);
  const diisi = await dompet();
  expect(diisi.wang).toBeLessThan(awal.wang);
  expect((await stor(page)).wang).toBeCloseTo(diisi.wang, 2);
  await expect(page.getByText(/^Isi minyak · /)).toContainText(/penuh/i, { timeout: 30_000 });
  await page.getByRole("button", { name: "Tutup" }).click();
  await page.getByRole("button", { name: "Keluar ke lobi" }).click();

  await page.getByRole("radio", { name: /Gen-2/ }).check();
  await page.getByRole("button", { name: "Masuk bandar" }).click();
  await siap(page);
  await page.evaluate(() => {
    window.__mks?.hauskanKenderaan({ fuel: 0 });
    window.__mks?.goToMotor();
  });
  await tindakan(page, /^MINTA BANTUAN$/);
  await page.getByRole("button", { name: /^Panggil Raju/ }).click();
  const tukar = page.getByRole("button", { name: /^Tukar bateri/i });
  await expect(tukar).toBeVisible({ timeout: 20_000 });
  const sebelum = await dompet();
  await tukar.click();
  await expect.poll(async () => (await dompet()).haus["gen-2-matic"][1], { timeout: 30_000 }).toBe(1);
  expect((await dompet()).wang).toBeLessThan(sebelum.wang);
  await page.waitForTimeout(4_000);
  await page.getByRole("button", { name: "Tutup" }).click();

  // Mengecas dibayar sekali selepas berhenti, mengikut jumlah yang masuk.
  await page.evaluate(() => window.__mks?.hauskanKenderaan({ fuel: 0.5 }));
  await tunggang(page, [
    [-50, 40],
    [-90, 70],
    [-148, 100],
  ]);
  await page.evaluate(() => window.__mks?.parkAtCharger("stesen-cas-1"));
  await tindakan(page, /^CAS BATERI/);
  const { wang } = await dompet();
  const bateri = () =>
    page.evaluate(
      () => window.__mks?.store.getState().vehicles.find((v) => v.owned && v.id === "gen-2-matic")?.fuel ?? 0,
    );
  const rendah = await bateri();
  await page.getByRole("button", { name: /^Mula/ }).click();
  await page.waitForTimeout(5_000);
  await page.getByRole("button", { name: /^(Henti|Berhenti)/ }).click();
  await expect.poll(async () => (await dompet()).wang, { timeout: 15_000 }).toBeLessThan(wang);
  expect(await bateri()).toBeGreaterThan(rendah);
  expect((await stor(page)).wang).toBeCloseTo((await dompet()).wang, 2);
  expect(ali.ralat).toEqual([]);
  await ali.context.close();
});
