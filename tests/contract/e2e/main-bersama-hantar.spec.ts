/**
 * E2E Pelan 048 — penghantaran bersama dalam bandar 3D, satu pemain di bandar + satu pemain di lobi.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan TEMPATAN sahaja oleh `playwright.online-tempatan.config.ts` (pelayan bilik tiruan
 * `scripts/bilik-tiruan.ts` dengan `RoomCore` + `RoomDelivery` sebenar), desktop-chrome. Laluan Worker sebenar
 * diuji oleh `penghantaran-worker.spec.ts` di Actions.
 *
 * UI dituntut (selain 047a/047b):
 * - bar `region` "Bilik online" memaparkan wang online pemain sendiri (format `formatRinggit`, contoh "RM 500.00")
 *   selepas pelayan menghantar `board`; butang "Papan bilik" (`aria-expanded`) membuka `list` bernama
 *   "Papan bilik" dengan satu `listitem` setiap pemain bersambung: nama, "N parsel" dan wang;
 * - lobi: setiap `listitem` dalam "Pemain dalam bilik" juga memaparkan "N parsel" dan wang pemain itu;
 * - gudang online menggunakan butang solo yang sama ("Imbas", "Muat", "Bertolak (N parsel)"); "Muat" hanya
 *   memuat selepas pelayan membalas `result` ok; serah terima online: pelanggan sentiasa di rumah
 *   ("Ambil bukti", baki COD, "Serahkan parsel"), ganjaran dari pelayan.
 * API ujian dev: `travelTo(zoneId)` — berjalan kaki ke zon dalam lompatan ≤ 8 m setiap 1000 ms, menghantar
 * `pos` serta-merta selepas setiap lompatan, selesai apabila `state().nearbyZoneId === zoneId`
 * (`goTo` ialah teleport dan ditolak pelayan dengan `fix`). `state()` sedia ada (`phase`, `cargo`,
 * `actionLabel`, `nearbyZoneId`).
 */
import { type Browser, type Page, expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
const DESK = "zone-pickup-1";
const RM = (n: number) => new RegExp(`RM\\s?${n.toFixed(2).replace(".", "\\.")}`);
/** RM3 hingga RM8 waktu kerja, atau 1.5 kali ganda pada syif malam: jam pelayan boleh berada di mana-mana. */
const EARNED = /RM\s?5(?:0[3-8]\.00|0[47]\.50|09\.00|10\.50|12\.00)/;
/** Premis 24 jam sahaja, supaya hasil ujian tidak bergantung pada jam pelayan. */
const BUKA_24_JAM = /Kedai Runcit Mak Minah|Klinik Desa Sejahtera|Pasar Mini Pak Din/;

type MksState = {
  phase: string;
  actionLabel: string;
  nearbyZoneId: string | null;
  cargo: { id: string; status: string; target: string; cod: number }[];
};
type Api = { state(): MksState; travelTo(zone: string): Promise<void> };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.state());

async function travelTo(page: Page, zone: string) {
  await page.evaluate((z) => (window as unknown as { __mks: Api }).__mks.travelTo(z), zone);
  await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 10_000 }).toBe(zone);
}

async function action(page: Page, label: string) {
  await expect.poll(async () => (await state(page)).actionLabel, { timeout: 10_000 }).toBe(label);
  await page.keyboard.press("KeyE");
}

async function payCod(page: Page, cod: number) {
  if (cod <= 0) return;
  const note = [20, 50, 100].find((n) => n >= cod) ?? 100;
  const btn = page.getByRole("button", { name: `Baki ${(note - cod).toFixed(2)}`, exact: true });
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(btn).toHaveCount(0);
}

const fixes = new Map<Page, number>();

async function lobby(browser: Browser, name: string) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 800, height: 450 },
  });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`[${name} konsol] ${m.text()}`);
  });
  page.on("pageerror", (e) => console.log(`[${name} halaman] ${e.message}`));
  fixes.set(page, 0);
  page.on("websocket", (ws) => {
    ws.on("framereceived", (f) => {
      if (/"t":"fix"/.test(f.payload.toString())) fixes.set(page, (fixes.get(page) ?? 0) + 1);
    });
  });
  await page.goto("/?touch=0");
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("region", { name: "Main bersama" }).getByLabel("Nama samaran").fill(name);
  return page;
}

const row = (page: Page, name: string) =>
  page.getByRole("list", { name: "Pemain dalam bilik" }).getByRole("listitem").filter({ hasText: name });

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Pelayan bilik tidak hidup di ${ONLINE}`).toBe(200);
});

test("penghantaran bersama: muat dari kolam bilik, hantar COD, wang pelayan, papan dan lobi dikemas kini", async ({
  browser,
  playwright,
  isMobile,
}) => {
  test.skip(isMobile, "kawalan papan kekunci: desktop sahaja");
  test.setTimeout(240_000);
  const second = await playwright.chromium.launch(test.info().project.use.launchOptions);
  try {
    const a = await lobby(browser, "Ali");
    await a.getByRole("button", { name: "Cipta bilik" }).click();
    const codeEl = a.getByLabel("Kod bilik semasa");
    await expect(codeEl).toHaveText(CODE, { timeout: 15_000 });
    const code = (await codeEl.textContent())?.trim() ?? "";

    // B kekal di lobi (tiada WebGL).
    const b = await lobby(second, "Siti");
    await b.getByLabel("Kod bilik", { exact: true }).fill(code);
    await b.getByRole("button", { name: "Sertai" }).click();
    await expect(b.getByLabel("Kod bilik semasa")).toHaveText(code, { timeout: 15_000 });
    await expect(row(b, "Ali")).toContainText("0 parsel");
    await expect(row(b, "Ali")).toContainText(RM(500));

    // A masuk bandar dengan E-Skuter (lalai).
    await a.getByRole("button", { name: "Masuk bandar" }).click();
    await expect(a.locator("canvas[data-engine]")).toBeVisible({ timeout: 20_000 });
    const bar = a.getByRole("region", { name: "Bilik online" });
    await expect(bar).toBeVisible();
    await expect(bar).toContainText(RM(500), { timeout: 10_000 });

    // Gudang: kolam bilik, imbas dan muat satu parsel (disahkan pelayan), bertolak.
    await travelTo(a, DESK);
    await action(a, "BUKA GUDANG");
    await a
      .locator(".wh-row")
      .filter({ hasText: BUKA_24_JAM })
      .getByRole("button", { name: "Imbas", exact: true })
      .first()
      .click();
    await a
      .locator(".wh-row")
      .filter({ hasText: BUKA_24_JAM })
      .getByRole("button", { name: "Muat", exact: true })
      .first()
      .click();
    await a.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
    await expect.poll(async () => (await state(a)).phase).toBe("delivering");
    const [parcel] = (await state(a)).cargo;
    expect(parcel.status).toBe("out_for_delivery");

    // Serah terima di alamat: pelanggan di rumah, COD jika ada, ganjaran dari pelayan.
    await travelTo(a, parcel.target);
    await action(a, "SERAH PARSEL");
    const proof = a.getByRole("button", { name: "Ambil bukti" });
    await expect(proof).toBeVisible();
    await payCod(a, parcel.cod);
    await proof.click();
    await a.getByRole("button", { name: "Serahkan parsel" }).click();
    await expect
      .poll(async () => (await state(a)).cargo.find((p) => p.id === parcel.id)?.status, { timeout: 10_000 })
      .toBe("delivered");
    await expect(bar).toContainText(EARNED, { timeout: 10_000 });

    // Papan bilik di bandar.
    const toggle = bar.getByRole("button", { name: "Papan bilik" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const board = a.getByRole("list", { name: "Papan bilik" }).getByRole("listitem");
    await expect(board).toHaveCount(2);
    await expect(board.filter({ hasText: "Ali" })).toContainText("1 parsel");
    await expect(board.filter({ hasText: "Ali" })).toContainText(EARNED);
    await expect(board.filter({ hasText: "Siti" })).toContainText("0 parsel");

    // Lobi B dikemas kini.
    await expect(row(b, "Ali")).toContainText("1 parsel", { timeout: 10_000 });
    await expect(row(b, "Ali")).toContainText(EARNED);

    // Perjalanan munasabah tidak pernah dibetulkan pelayan.
    expect(fixes.get(a)).toBe(0);

    await bar.getByRole("button", { name: "Keluar ke lobi" }).click();
    await expect(a.getByLabel("Kod bilik semasa")).toHaveText(code);
    await expect(row(a, "Ali")).toContainText("1 parsel");
  } finally {
    await second.close();
  }
});
