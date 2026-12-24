/**
 * E2E Pelan 047b — dua pemain dalam bandar yang sama melalui Worker tempatan (`wrangler dev`).
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Pindaan 4 (2026-12-13, keputusan pemilik "pecah dua"): dijalankan secara TEMPATAN sahaja oleh
 * `playwright.online-tempatan.config.ts` dengan pelayan bilik tiruan Node (`scripts/bilik-tiruan.ts`, `RoomCore`
 * sebenar), desktop-chrome sahaja. Runner Actions tanpa GPU tidak mampu melukis bandar untuk dua pelayar;
 * laluan Worker sebenar diuji oleh `geganti-worker.spec.ts`.
 * UI dituntut (selain 047a):
 * - lobi dalam bilik: `radiogroup` bernama "Kenderaan" berisi satu `radio` setiap kenderaan katalog
 *   (nama = `VehicleModel.name`), lalai "E-Skuter Gen-2"; butang "Masuk bandar";
 * - dunia online: `region` "Bilik online" dengan butang "Keluar ke lobi" (kembali ke lobi, bilik kekal).
 * API ujian dev: `onlineWorld()` (lihat `bandar-online-bajet.spec.ts`), `state()` dan `goTo()` sedia ada.
 * Pemain bermula berjalan kaki di ONLINE_SPAWN (0, 0); kenderaan pilihan diparkir di gudang.
 *
 * Pindaan 1 (2026-12-13): pemain B dilancarkan dalam proses pelayar berasingan. Pada runner Ubuntu
 * (WebGL perisian), dua konteks dalam satu proses berkongsi satu proses GPU: lukisan bandar A menghentikan
 * bingkai B, jadi kanvas B tidak pernah diukur dan dunia B tidak bermula (larian 49018377566).
 * Pindaan 2 (2026-12-13): dua pelayar WebGL perisian berebut CPU runner (larian 49018938769: API ujian B
 * belum sedia 5 s selepas kanvas muncul). Viewport 800×450 mengurangkan kos lukisan; `window.__mks` ditunggu
 * di lobi (sebelum bandar dilukis) hingga 30 s; ralat konsol dan halaman dicetak untuk diagnosis.
 * Pindaan 3 (2026-12-13): larian 49019391655 — B tidak nampak A dalam 20 s di Actions, tetapi aliran sama
 * lulus secara tempatan dengan pelayan bilik tiruan. Diagnosis tambahan: kadar bingkai setiap pemain
 * dicetak; jika gagal, tangkapan skrin B dilampirkan dan keadaan online A/B dicetak. Larian 49021697250:
 * A hanya bergerak 1.6 m dalam 15 s dan B berhenti menerima A — log WebSocket setiap pemain (kiraan jenis
 * mesej, `fix`/`err` dan `pos` terakhir) dicetak apabila gagal.
 */
import { type Browser, type Page, expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

type Remote = { id: string; name: string; x: number; z: number; vk: string; lod: string; label: boolean };
type Api = {
  onlineWorld(): { active: boolean; remotes: Remote[] };
  state(): { pos: { x: number; z: number } };
  goTo(zone: string): void;
};
const remote = async (page: Page, name: string) =>
  (await page.evaluate(() => (window as unknown as { __mks: Api }).__mks.onlineWorld())).remotes.find(
    (r) => r.name === name,
  );
const self = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Api }).__mks.state().pos);
/** Bingkai sesaat dalam 2 s (diagnosis CI sahaja; tiada asersi). */
const fps = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((done) => {
        let frames = 0;
        const start = performance.now();
        const step = () => {
          frames++;
          if (performance.now() - start < 2000) requestAnimationFrame(step);
          else done(Math.round(frames / 2));
        };
        requestAnimationFrame(step);
      }),
  );
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

async function lobby(browser: Browser, name: string) {
  // Pelayar yang dilancarkan sendiri tidak mewarisi `use.baseURL`; beri secara jelas.
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 800, height: 450 },
  });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`[${name} konsol] ${m.text()}`);
  });
  page.on("pageerror", (e) => console.log(`[${name} halaman] ${e.message}`));
  const wsLog = { counts: {} as Record<string, number>, notable: [] as string[] };
  wsLogs.set(page, wsLog);
  page.on("websocket", (ws) => {
    if (!ws.url().includes("/bilik/")) return;
    const note = (dir: string, payload: string | Buffer) => {
      const text = payload.toString();
      const t = /"t":"(\w+)"/.exec(text)?.[1] ?? "?";
      wsLog.counts[`${dir}:${t}`] = (wsLog.counts[`${dir}:${t}`] ?? 0) + 1;
      if (t === "fix" || t === "err" || t === "leave" || t === "join" || (dir === "keluar" && t === "pos")) {
        wsLog.notable.push(`${Math.round(performance.now())} ${dir} ${text.slice(0, 140)}`);
        if (wsLog.notable.length > 40) wsLog.notable.splice(0, wsLog.notable.length - 40);
      }
    };
    ws.on("framesent", (f) => note("keluar", f.payload));
    ws.on("framereceived", (f) => note("masuk", f.payload));
    ws.on("close", () => wsLog.notable.push(`${Math.round(performance.now())} soket ditutup`));
  });
  await page.goto("/?touch=0");
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("region", { name: "Main bersama" }).getByLabel("Nama samaran").fill(name);
  return page;
}

async function enterCity(page: Page, vehicle?: string) {
  const group = page.getByRole("radiogroup", { name: "Kenderaan" });
  await expect(group).toBeVisible();
  await expect(group.getByRole("radio", { name: "E-Skuter Gen-2" })).toBeChecked();
  if (vehicle) await group.getByRole("radio", { name: vehicle }).check();
  await page.getByRole("button", { name: "Masuk bandar" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("region", { name: "Bilik online" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
}

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Worker tempatan tidak hidup di ${ONLINE}`).toBe(200);
});

// Halaman yang tertinggal terus melukis bandar dan memperlahankan ujian seterusnya dalam pelayar yang sama.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test("dua pemain: nampak, bergerak, lompatan ditolak, keluar memudar", async ({ browser, playwright, isMobile }) => {
  test.skip(isMobile, "kawalan papan kekunci: desktop sahaja");
  test.setTimeout(180_000);
  const second = await playwright.chromium.launch(test.info().project.use.launchOptions);
  try {
    await duaPemain(browser, second);
  } catch (error) {
    await diagnose(browser, second);
    throw error;
  } finally {
    await second.close();
  }
});

const wsLogs = new Map<Page, { counts: Record<string, number>; notable: string[] }>();

/** Diagnosis kegagalan sahaja: tangkapan skrin B dan keadaan online setiap halaman. */
async function diagnose(...browsers: Browser[]) {
  for (const [i, br] of browsers.entries()) {
    for (const page of br.contexts().flatMap((c) => c.pages())) {
      const state = await page
        .evaluate(() => {
          const mks = (window as unknown as { __mks?: Api }).__mks;
          return { mks: !!mks, world: mks?.onlineWorld(), pos: mks?.state().pos, hidden: document.visibilityState };
        })
        .catch((e: Error) => ({ ralat: e.message }));
      console.log(`[diagnosis ${i ? "B" : "A"}] ${JSON.stringify(state)}`);
      const log = wsLogs.get(page);
      if (log) console.log(`[ws ${i ? "B" : "A"}] ${JSON.stringify(log.counts)}\n  ${log.notable.join("\n  ")}`);
      if (i) {
        const shot = await page.screenshot().catch(() => null);
        if (shot) await test.info().attach("tangkapan-b", { body: shot, contentType: "image/png" });
      }
    }
  }
}

async function duaPemain(browser: Browser, second: Browser) {
  const a = await lobby(browser, "Ali");
  await a.getByRole("button", { name: "Cipta bilik" }).click();
  const codeEl = a.getByLabel("Kod bilik semasa");
  await expect(codeEl).toHaveText(CODE, { timeout: 15_000 });
  const code = (await codeEl.textContent())?.trim() ?? "";

  const b = await lobby(second, "Siti");
  await b.getByLabel("Kod bilik", { exact: true }).fill(code);
  await b.getByRole("button", { name: "Sertai" }).click();
  await expect(b.getByLabel("Kod bilik semasa")).toHaveText(code, { timeout: 15_000 });

  await enterCity(a);
  await enterCity(b, "Basikal");
  console.log(`[fps] Ali=${await fps(a)} Siti=${await fps(b)}`);

  // B nampak A di tempat mula, berjalan kaki, model penuh dengan nama.
  await expect
    .poll(() => remote(b, "Ali"), { timeout: 20_000 })
    .toMatchObject({ vk: "kaki", lod: "penuh", label: true });
  await expect(b.getByText("Ali", { exact: true })).toBeVisible();
  const start = await self(a);
  expect(dist(start, { x: 0, z: 0 })).toBeLessThan(40);
  await expect.poll(() => remote(a, "Siti"), { timeout: 20_000 }).toBeTruthy();

  // A berjalan dengan papan kekunci; B nampak A bergerak.
  await a.keyboard.down("w");
  try {
    await expect.poll(async () => dist(await self(a), start), { timeout: 15_000, intervals: [100] }).toBeGreaterThan(4);
  } finally {
    await a.keyboard.up("w");
  }
  const walked = await self(a);
  await expect
    .poll(
      async () => {
        const r = await remote(b, "Ali");
        return r ? dist(r, walked) : Number.POSITIVE_INFINITY;
      },
      { timeout: 10_000 },
    )
    .toBeLessThan(1.5);

  // Lompatan (teleport ujian) ditolak pelayan: B tidak nampak lompatan; A dibetulkan kembali.
  await a.evaluate(() => (window as unknown as { __mks: Api }).__mks.goTo("zone-delivery-1"));
  const seen: number[] = [];
  for (let i = 0; i < 20; i++) {
    const r = await remote(b, "Ali");
    if (r) seen.push(dist(r, walked));
    await b.waitForTimeout(150);
  }
  expect(Math.max(...seen), "B tidak pernah nampak A di lokasi lompatan").toBeLessThan(10);
  await expect.poll(async () => dist(await self(a), walked), { timeout: 10_000 }).toBeLessThan(10);

  // A keluar ke lobi: bilik kekal, B melihat A pudar dan hilang.
  await a.getByRole("button", { name: "Keluar ke lobi" }).click();
  await expect(a.getByLabel("Kod bilik semasa")).toHaveText(code);
  await expect.poll(() => remote(b, "Ali"), { timeout: 10_000 }).toBeUndefined();
  await expect(b.getByText("Ali", { exact: true })).toHaveCount(0);
}
