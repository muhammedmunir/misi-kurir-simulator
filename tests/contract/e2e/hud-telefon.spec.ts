/**
 * E2E kontrak Pelan 050 — HUD dan panel telefon: dunia kelihatan, panel tidak bersepah.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Konfigurasi Playwright utama, projek pixel-7 sahaja. Setiap ujian mencipta konteks sentuh sendiri:
 * landskap 823×309 (Redmi 9 pemilik) dan landskap 863×360 (Pixel 7). Potret digugurkan pada 2026-12-23.
 *
 * Punca (diukur perancang pada master 4755441, 2026-12-14, probe `hud-telefon` di bawah):
 * - landskap: dunia kelihatan 58.5% (kaki), 60.5% (basikal), 58.6% (kereta); potret 75.7% / 77.8% / 75.9%;
 * - landskap: panel gudang memaparkan 0 baris parsel lengkap; kad status/tugas dan butang tindakan
 *   terpotong di tepi panel gudang, minyak dan serah terima; potret: butang BREK terpotong di tepi panel minyak;
 * - `onlineDemo` tiada papan bilik, jadi papan landskap tidak boleh diuji tanpa pelayan.
 *
 * Takrif "unsur HUD pejal" (`solids`): unsur DOM kelihatan (visibility visible, kelegapan terkumpul ≥ 0.3,
 * bersilang viewport) yang berlatar `background-color` alfa ≥ 0.3, ATAU kawalan/imej (button, img, svg,
 * canvas, meter, input, select, textarea), ATAU mempunyai nod teks sendiri berwarna alfa ≥ 0.3.
 * Dikecualikan: kanvas dunia `canvas[data-engine]` dan zon sentuh kayu bedik `.touch-stick` (tidak dilukis
 * sehingga disentuh). Unsur yang meliputi ≥ 90% viewport (contoh latar malap panel) tidak dikira liputan.
 * Liputan HUD = pecahan titik grid 8 px yang jatuh dalam mana-mana unsur pejal; dunia kelihatan = 1 − liputan.
 *
 * Dituntut:
 * A. Dunia kelihatan: landskap ≥ 0.70 pada kedua-dua saiz — berjalan kaki, mengayuh basikal, memandu kereta.
 * B. Landskap: panel gudang memaparkan ≥ 3 baris `.wh-row` lengkap tanpa menatal (dalam viewport dan dalam
 *    kawasan tatal panel).
 * C. Panel gudang, "Isi minyak / Cas" dan "Panel Serah Terima" (kedua-dua saiz): tiada unsur pejal di luar
 *    panel yang bertindih SEBAHAGIAN dengan kotak panel (terpotong di tepi). Unsur di bawah panel mesti
 *    tersembunyi, berada sepenuhnya di bawah panel, atau tidak bersilang. Unsur ≥ 90% viewport diabaikan.
 * D. Online landskap: `__mks.onlineDemo(n)` turut mengisi papan bilik (`board`) supaya butang "Papan bilik"
 *    wujud. Papan terbuka tidak bertindih butang tindakan sentuh (`.touch-btn`), dan dunia kelihatan ≥ 0.65
 *    dengan bar bilik (papan tertutup).
 * Teks petunjuk HUD kekal dalam DOM (kontrak 005 Langkah 10 B20); ia boleh disembunyikan secara visual.
 */
import { type Browser, type Locator, type Page, expect, test } from "@playwright/test";

type Api = {
  state(): { actionLabel: string; nearbyZoneId: string | null; onFoot: boolean };
  goTo(z: string): void;
  goToMotor(): void;
  kurierLama(level: number): void;
  setMoney(n: number): void;
  beliKenderaan(id: string): void;
  gunaKenderaan(id: string): void;
  prepareVehicleRoute(r: string): void;
  finishMotorTransition(): void;
  setActiveFuel(n: number): void;
  parkAtPump(): void;
  setNextCustomer(m: string): void;
  previewHandover(z: string): void;
  onlineDemo(n: number): void;
};

const LANDSKAP = { width: 823, height: 309 };
/** Pixel 7 melintang. Sejak 2026-12-23 telefon wajib melintang, jadi susun atur potret 412×915 tidak lagi dituntut. */
const PIXEL = { width: 863, height: 360 };
const MIN_WORLD = { landskap: 0.7, "landskap Pixel 7": 0.7 };

const api = <T>(page: Page, fn: (a: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__mks)`) as Promise<Awaited<T>>;

/** Dipasang sebelum muat: fungsi ukuran DOM (lihat takrif dalam docblock). */
function installProbe() {
  const alpha = (c: string) => {
    const m = c.match(/[\d.]+/g);
    if (!m || m.length < 3) return 0;
    return m.length >= 4 ? Number(m[3]) : 1;
  };
  const solids = (exclude: Element | null = null) => {
    const vw = innerWidth;
    const vh = innerHeight;
    const out: { el: Element; r: DOMRect }[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (exclude && (el === exclude || exclude.contains(el))) continue;
      if (el.matches("canvas[data-engine], .touch-stick")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) continue;
      const s = getComputedStyle(el);
      if (s.visibility !== "visible" || s.display === "none") continue;
      let op = 1;
      for (let n: Element | null = el; n && n !== document.documentElement; n = n.parentElement)
        op *= Number(getComputedStyle(n).opacity);
      if (op < 0.3) continue;
      if (r.width * r.height >= 0.9 * vw * vh) continue;
      const bg = alpha(s.backgroundColor) >= 0.3;
      const control = /^(BUTTON|IMG|svg|CANVAS|METER|INPUT|SELECT|TEXTAREA)$/i.test(el.tagName);
      const text =
        [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim()) && alpha(s.color) >= 0.3;
      if (bg || control || text) out.push({ el, r });
    }
    return out;
  };
  const w = window as unknown as Record<string, unknown>;
  w.__hudWorld = () => {
    const list = solids();
    let total = 0;
    let hit = 0;
    for (let x = 4; x < innerWidth; x += 8)
      for (let y = 4; y < innerHeight; y += 8) {
        total++;
        if (list.some(({ r }) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) hit++;
      }
    return 1 - hit / total;
  };
  w.__panelClutter = (panel: Element) => {
    const p = panel.getBoundingClientRect();
    const bad: string[] = [];
    for (const { el, r } of solids(panel)) {
      if (el.contains(panel)) continue;
      const ix = Math.min(r.right, p.right) - Math.max(r.left, p.left);
      const iy = Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top);
      if (ix <= 0 || iy <= 0) continue;
      const inside = r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom;
      if (!inside)
        bad.push(
          `<${el.tagName.toLowerCase()} class="${el.className}"> "${(el.textContent ?? "").trim().slice(0, 30)}"`,
        );
    }
    return bad;
  };
}

const world = (page: Page) => page.evaluate(() => (window as unknown as { __hudWorld(): number }).__hudWorld());
const clutter = (panel: Locator) =>
  panel.evaluate((el) => (window as unknown as { __panelClutter(e: Element): string[] }).__panelClutter(el));

async function phone(browser: Browser, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript(installProbe);
  await page.goto("/?touch=1");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("HUD Telefon");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
  // Teks skrin muat dikira sebagai unsur HUD, jadi ukuran hanya bermakna selepas gambar pertama siap dilukis.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 40_000 })
    .toBe("siap");
  return page;
}

/** Naik kenderaan mengambil 8 hingga 15 s dalam pelukis perisian apabila komputer perlahan. */
async function tapAction(page: Page, label?: string) {
  if (label)
    await expect.poll(async () => (await api(page, (a) => a.state())).actionLabel, { timeout: 25_000 }).toBe(label);
  const current = label ?? (await api(page, (a) => a.state())).actionLabel;
  await page.getByRole("button", { name: current, exact: true }).first().tap();
}

async function intoCar(page: Page) {
  await api(page, (a) => {
    a.kurierLama(20);
    a.setMoney(999_999);
    a.goTo("zone-pickup-1");
    a.beliKenderaan("hatchback-13");
    a.gunaKenderaan("hatchback-13");
    a.prepareVehicleRoute("jalan");
    a.goToMotor();
  });
  await tapAction(page, "MASUK KERETA");
  await expect.poll(async () => (await api(page, (a) => a.state())).onFoot, { timeout: 30_000 }).toBe(false);
  await api(page, (a) => a.finishMotorTransition());
}

for (const [name, viewport] of [
  ["landskap", LANDSKAP],
  ["landskap Pixel 7", PIXEL],
] as const) {
  test(`${name}: dunia kelihatan ≥ ${MIN_WORLD[name]} — kaki, basikal, kereta`, async ({ browser }, info) => {
    test.skip(info.project.name !== "pixel-7", "telefon: projek pixel-7 sahaja");
    test.setTimeout(180_000);
    const page = await phone(browser, viewport);
    const seen: Record<string, number> = {};
    await page.waitForTimeout(1500);
    seen.kaki = await world(page);

    await api(page, (a) => a.goToMotor());
    await tapAction(page, "NAIK BASIKAL");
    await expect.poll(async () => (await api(page, (a) => a.state())).onFoot, { timeout: 30_000 }).toBe(false);
    await page.waitForTimeout(1500);
    seen.basikal = await world(page);
    await tapAction(page, "TURUN BASIKAL");
    await expect.poll(async () => (await api(page, (a) => a.state())).onFoot, { timeout: 30_000 }).toBe(true);

    await intoCar(page);
    // Yang diukur ialah HUD biasa, bukan notis naik level daripada persediaan ujian ini.
    await expect(page.locator('.notis[data-jenis="naik"]')).toHaveCount(0, { timeout: 20_000 });
    await page.waitForTimeout(1500);
    seen.kereta = await world(page);
    console.log(`[hud-telefon ${name}]`, JSON.stringify(seen));
    for (const [mode, value] of Object.entries(seen))
      expect(value, `${name} ${mode}: dunia kelihatan`).toBeGreaterThanOrEqual(MIN_WORLD[name]);
    await page.context().close();
  });

  test(`${name}: panel minyak dan serah terima tidak bersepah; gudang ≥ 3 parsel`, async ({ browser }, info) => {
    test.skip(info.project.name !== "pixel-7", "telefon: projek pixel-7 sahaja");
    test.setTimeout(180_000);
    const page = await phone(browser, viewport);

    // Gudang
    await api(page, (a) => a.goTo("zone-pickup-1"));
    await tapAction(page, "BUKA GUDANG");
    const wh = page.getByRole("region", { name: "Gudang: meja isihan" });
    await expect(wh).toBeVisible();
    await page.waitForTimeout(800);
    // Pada mesin yang sibuk panel masih menganjak naik selepas 800 ms; ukuran hanya sah selepas ia berhenti.
    await wh.evaluate((p) => Promise.all(p.getAnimations({ subtree: true }).map((a) => a.finished)));
    expect(await clutter(wh), `${name} gudang: unsur terpotong di tepi panel`).toEqual([]);
    {
      const rows = await wh.evaluate((panel) => {
        const p = panel.getBoundingClientRect();
        return [...panel.querySelectorAll(".wh-row")].filter((row) => {
          const b = row.getBoundingClientRect();
          let top = Math.max(0, p.top);
          let bottom = Math.min(innerHeight, p.bottom);
          for (let n = row.parentElement; n && n !== panel.parentElement; n = n.parentElement) {
            if (/(auto|scroll|hidden)/.test(getComputedStyle(n).overflowY)) {
              const c = n.getBoundingClientRect();
              top = Math.max(top, c.top);
              bottom = Math.min(bottom, c.bottom);
            }
          }
          return b.height > 0 && b.top >= top - 0.5 && b.bottom <= bottom + 0.5;
        }).length;
      });
      expect(rows, "landskap: baris parsel lengkap kelihatan dalam panel gudang tanpa menatal").toBeGreaterThanOrEqual(
        3,
      );
    }
    await wh.getByRole("button", { name: "Tutup", exact: true }).tap();
    await expect(wh).toHaveCount(0);

    // Stesen minyak
    await intoCar(page);
    await tapAction(page, "KELUAR KERETA");
    await expect.poll(async () => (await api(page, (a) => a.state())).onFoot, { timeout: 30_000 }).toBe(true);
    await api(page, (a) => {
      a.setActiveFuel(5);
      a.parkAtPump();
    });
    await tapAction(page, "ISI MINYAK / CAS");
    const pump = page.getByRole("region", { name: "Isi minyak / Cas" });
    await expect(pump).toBeVisible();
    await page.waitForTimeout(800);
    expect(await clutter(pump), `${name} minyak: unsur terpotong di tepi panel`).toEqual([]);
    await pump.getByRole("button", { name: "Tutup", exact: true }).tap();
    await expect(pump).toHaveCount(0);

    // Serah terima
    await api(page, (a) => {
      a.goTo("zone-delivery-1");
      a.setNextCustomer("home");
      a.previewHandover("zone-delivery-1");
    });
    const handover = page.getByRole("dialog", { name: "Panel Serah Terima" });
    await expect(handover).toBeVisible();
    await page.waitForTimeout(800);
    expect(await clutter(handover), `${name} serah terima: unsur terpotong di tepi panel`).toEqual([]);
    await page.context().close();
  });
}

test("landskap online: papan bilik tidak menutup butang tindakan; dunia ≥ 0.65 dengan bar bilik", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "pixel-7", "telefon: projek pixel-7 sahaja");
  test.setTimeout(120_000);
  const page = await phone(browser, LANDSKAP);
  await api(page, (a) => a.onlineDemo(3));
  const bar = page.getByRole("region", { name: "Bilik online" });
  await expect(bar).toBeVisible();
  await page.waitForTimeout(1500);
  const seen = await world(page);
  console.log("[hud-telefon landskap online]", seen.toFixed(3));
  expect(seen, "landskap online: dunia kelihatan").toBeGreaterThanOrEqual(0.65);

  const toggle = bar.getByRole("button", { name: "Papan bilik" });
  await expect(toggle, "onlineDemo mesti mengisi papan bilik").toBeVisible();
  await toggle.tap();
  const board = page.getByRole("list", { name: "Papan bilik" });
  await expect(board).toBeVisible();
  const b = await board.boundingBox();
  expect(b).not.toBeNull();
  for (const btn of await page.locator(".touch-btn").all()) {
    if (!(await btn.isVisible())) continue;
    const r = await btn.boundingBox();
    if (!b || !r) continue;
    const overlap = b.x < r.x + r.width && r.x < b.x + b.width && b.y < r.y + r.height && r.y < b.y + b.height;
    expect(overlap, `papan bilik menutup butang "${(await btn.textContent())?.trim()}"`).toBe(false);
  }
  await page.context().close();
});
