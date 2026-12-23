/**
 * E2E Pelan 049 — sambung semula automatik di bandar 3D, kemunculan semula selepas lobi, papan bilik dalam
 * landskap telefon dan aksesibiliti lobi/papan.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan TEMPATAN sahaja oleh `playwright.online-tempatan.config.ts` (pelayan tiruan
 * `scripts/bilik-tiruan.ts` dengan `RoomHost` sebenar), desktop-chrome; ujian landskap mencipta konteks
 * 823×309 sentuh sendiri (Redmi 9 landskap, sama seperti `landscape-overlap.spec.ts`).
 *
 * UI dituntut (selain 047a/047b/048):
 * - putus sambungan tidak bersih → pemain kekal di bandar (kanvas + bar "Bilik online"), jalur `status`
 *   (aria-live) mengandungi "Menyambung semula" sehingga `welcome` diterima semula; muatan dikekalkan jika
 *   pelayan masih memegangnya (`held` sepadan), perjalanan dan serahan diteruskan tanpa `fix`;
 * - "Keluar ke lobi" menghantar `lobi`; masuk bandar semula bermula di titik mula tanpa `fix`;
 * - butang "Papan bilik": `aria-expanded` + `aria-controls` = id senarai "Papan bilik"; fokus papan kekunci
 *   kelihatan (`:focus-visible` dengan outline atau box-shadow);
 * - landskap 823×309: papan terbuka berada dalam viewport dan tidak bertindih `.nav-hud` (yang kekal
 *   kelihatan); butang bar dan lobi ≥ 44×44 px; teks baris lobi/papan dan butang kontras ≥ 4.5:1.
 * API ujian dev: `onlineDrop(): void` — menutup soket semasa dengan kod 4000 (seperti rangkaian hilang) TANPA
 * `leaveRoom`; klien mesti mengendalikannya melalui laluan sambung semula biasa. `travelTo` dan `state()`
 * seperti 048.
 */
import { type Browser, type Locator, type Page, expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
const DESK = "zone-pickup-1";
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
type Api = { state(): MksState; travelTo(zone: string): Promise<void>; onlineDrop(): void };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.state());

async function travelTo(page: Page, zone: string) {
  await page.evaluate((z) => (window as unknown as { __mks: Api }).__mks.travelTo(z), zone);
  await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 10_000 }).toBe(zone);
}

async function action(page: Page, label: string) {
  await expect.poll(async () => (await state(page)).actionLabel, { timeout: 10_000 }).toBe(label);
  if (page.viewportSize()?.width === 823) await page.getByRole("button", { name: label, exact: true }).tap();
  else await page.keyboard.press("KeyE");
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

async function lobby(browser: Browser, name: string, landscape = false) {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: landscape ? { width: 823, height: 309 } : { width: 800, height: 450 },
    ...(landscape ? { hasTouch: true, isMobile: true } : {}),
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
  await page.goto(landscape ? "/?touch=1" : "/?touch=0");
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("region", { name: "Main bersama" }).getByLabel("Nama samaran").fill(name);
  return page;
}

const row = (page: Page, name: string) =>
  page.getByRole("list", { name: "Pemain dalam bilik" }).getByRole("listitem").filter({ hasText: name });

async function createRoom(page: Page) {
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  const codeEl = page.getByLabel("Kod bilik semasa");
  await expect(codeEl).toHaveText(CODE, { timeout: 15_000 });
  return (await codeEl.textContent())?.trim() ?? "";
}

async function enterCity(page: Page) {
  await page.getByRole("button", { name: "Masuk bandar" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 20_000 });
  const bar = page.getByRole("region", { name: "Bilik online" });
  await expect(bar).toContainText(/RM\s?\d/, { timeout: 10_000 });
  return bar;
}

/** Gudang: imbas + muat satu parsel (disahkan pelayan), bertolak. */
async function loadOne(page: Page) {
  await travelTo(page, DESK);
  await action(page, "BUKA GUDANG");
  for (const name of ["Imbas", "Muat"]) {
    const btn = page
      .locator(".wh-row")
      .filter({ hasText: BUKA_24_JAM })
      .getByRole("button", { name, exact: true })
      .first();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
  }
  const go = page.getByRole("button", { name: "Bertolak (1 parsel)" });
  await go.scrollIntoViewIfNeeded();
  await go.click();
  await expect.poll(async () => (await state(page)).phase).toBe("delivering");
  const [parcel] = (await state(page)).cargo;
  return parcel;
}

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Nisbah kontras WCAG antara warna teks dan latar legap terdekat (latar imej/kecerunan → null). */
async function contrast(el: Locator): Promise<number | null> {
  return el.evaluate((node) => {
    const rgba = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fg = rgba(getComputedStyle(node).color);
    let bg: number[] | null = null;
    for (let n: Element | null = node; n; n = n.parentElement) {
      const style = getComputedStyle(n);
      if (style.backgroundImage !== "none") return null;
      const c = rgba(style.backgroundColor);
      if (c.length >= 3 && (c.length === 3 || c[3] >= 0.99)) {
        bg = c;
        break;
      }
    }
    bg ??= [255, 255, 255];
    const [l1, l2] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  });
}

async function expectReadable(items: Locator, what: string) {
  for (const el of await items.all()) {
    if (!(await el.isVisible())) continue;
    const ratio = await contrast(el);
    if (ratio !== null) expect(ratio, `${what}: ${(await el.textContent())?.trim()}`).toBeGreaterThanOrEqual(4.5);
  }
}

async function expectTapSize(buttons: Locator, what: string) {
  for (const btn of await buttons.all()) {
    if (!(await btn.isVisible())) continue;
    const b = await btn.boundingBox();
    const label = (await btn.textContent())?.trim();
    expect(b?.width ?? 0, `${what}: lebar ${label}`).toBeGreaterThanOrEqual(44);
    expect(b?.height ?? 0, `${what}: tinggi ${label}`).toBeGreaterThanOrEqual(44);
  }
}

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Pelayan bilik tidak hidup di ${ONLINE}`).toBe(200);
});

test("sambung semula: kekal di bandar, muatan dikekalkan, serahan diteruskan; lobi → masuk semula tanpa fix", async ({
  browser,
  playwright,
  isMobile,
}) => {
  test.skip(isMobile, "kawalan papan kekunci: desktop sahaja");
  test.setTimeout(240_000);
  const second = await playwright.chromium.launch(test.info().project.use.launchOptions);
  try {
    const a = await lobby(browser, "Ali");
    const code = await createRoom(a);
    const b = await lobby(second, "Siti");
    await b.getByLabel("Kod bilik", { exact: true }).fill(code);
    await b.getByRole("button", { name: "Sertai" }).click();
    await expect(b.getByLabel("Kod bilik semasa")).toHaveText(code, { timeout: 15_000 });

    const bar = await enterCity(a);
    const parcel = await loadOne(a);

    // Rangkaian hilang: jalur status muncul, pemain kekal di bandar; B melihat Ali keluar dan kembali.
    await a.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineDrop());
    const banner = a.getByRole("status").filter({ hasText: /Menyambung semula/ });
    await expect(banner).toBeVisible({ timeout: 3000 });
    await expect(a.locator("canvas[data-engine]")).toBeVisible();
    await expect(bar).toBeVisible();
    await expect(banner).toHaveCount(0, { timeout: 20_000 });
    await expect(row(b, "Ali")).toBeVisible({ timeout: 15_000 });

    // Muatan dikekalkan (pelayan memegangnya) dan serahan berjaya selepas sambung semula.
    const after = await state(a);
    expect(after.phase).toBe("delivering");
    expect(after.cargo.map((p) => [p.id, p.status])).toEqual([[parcel.id, "out_for_delivery"]]);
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

    // Papan bilik: aria-controls dan fokus papan kekunci kelihatan.
    const toggle = bar.getByRole("button", { name: "Papan bilik" });
    const controls = await toggle.getAttribute("aria-controls");
    expect(controls, "aria-controls pada Papan bilik").toBeTruthy();
    await toggle.click();
    await expect(a.locator(`[id="${controls}"]`)).toHaveAttribute("aria-label", "Papan bilik");
    await toggle.click();
    // Fokus melalui papan kekunci: ke unsur seterusnya dan kembali.
    await toggle.focus();
    await a.keyboard.press("Tab");
    await a.keyboard.press("Shift+Tab");
    expect(await toggle.evaluate((el) => el === document.activeElement), "Papan bilik boleh dicapai dengan Tab").toBe(
      true,
    );
    const ring = await toggle.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        visible: el.matches(":focus-visible"),
        outline: s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0,
        shadow: s.boxShadow !== "none",
      };
    });
    expect(ring.visible).toBe(true);
    expect(ring.outline || ring.shadow, "cincin fokus kelihatan").toBe(true);

    // Keluar ke lobi → masuk semula: kemunculan di titik mula diterima pelayan (tiada kedudukan lama).
    await bar.getByRole("button", { name: "Keluar ke lobi" }).click();
    await expect(a.getByLabel("Kod bilik semasa")).toHaveText(code);
    await enterCity(a);
    await travelTo(a, DESK);
    expect(fixes.get(a), "pelayan membetulkan pemain (kedudukan lama atau seq)").toBe(0);
  } finally {
    await second.close();
  }
});

test("landskap 823×309: papan bilik tidak menutup panduan arah; lobi dan papan boleh dibaca dan disentuh", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "konteks landskap dicipta sendiri");
  test.setTimeout(180_000);
  const a = await lobby(browser, "Ali", true);
  await createRoom(a);

  // Lobi: sasaran sentuh dan kontras.
  const panel = a.getByRole("region", { name: "Main bersama" });
  await expectTapSize(panel.getByRole("button"), "lobi");
  await expectReadable(panel.getByRole("button"), "butang lobi");
  await expectReadable(row(a, "Ali"), "baris lobi");

  const bar = await enterCity(a);
  await loadOne(a);
  const nav = a.locator(".nav-hud");
  await expect(nav).toBeVisible();

  const toggle = bar.getByRole("button", { name: "Papan bilik" });
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const board = a.getByRole("list", { name: "Papan bilik" });
  await expect(board).toBeVisible();
  await expect(nav).toBeVisible();

  const box = await board.boundingBox();
  const navBox = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(navBox).not.toBeNull();
  if (box && navBox) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(823 + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(309 + 0.5);
    expect(overlaps(box, navBox), "papan bilik menutup panduan arah").toBe(false);
  }
  expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(823);

  await expectTapSize(bar.getByRole("button"), "bar bilik");
  await expectReadable(bar.getByRole("button"), "butang bar");
  await expectReadable(board.getByRole("listitem"), "baris papan");
  await a.context().close();
});
