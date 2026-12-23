/**
 * E2E Pelan 048 — penghantaran bersama melalui Worker + Durable Object sebenar, tanpa pelayar.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan oleh `playwright.online.config.ts` (GitHub Actions Ubuntu, `wrangler dev --env dev`), desktop sahaja.
 * Juga lulus terhadap `scripts/bilik-tiruan.ts` (pelayan tiruan mesti menggunakan glue yang sama dengan DO).
 *
 * Dituntut (lihat `src/__contract__/048-penghantaran-bersama.test.ts` untuk peraturan penuh):
 * - selepas `welcome`, pelayan menghantar `pool` (kolam bilik) dan `board` kepada pemain baharu, dan `board`
 *   kepada pemain lain;
 * - `act` → `result` kepada pelaku sahaja; perubahan kolam → `pool` kepada semua ahli; hantar berjaya →
 *   `board` kepada semua ahli; soket keluar bilik → muatannya kembali ke kolam (`pool` kepada yang tinggal);
 * - kedudukan untuk `act` = kedudukan sah terakhir yang diterima melalui `pos` (047b).
 */
import { expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const ORIGIN = "http://127.0.0.1:5181";
const DESK = { x: 20, z: 21 };
/** Pintu alamat = pusat lot + 9 pada z (`HOUSE.doorOffset`), salinan `DELIVERY_ZONES` supaya spec berdiri sendiri. */
const ZONES: Record<string, { x: number; z: number }> = {
  "zone-delivery-1": { x: 60, z: 29 },
  "zone-delivery-2": { x: -20, z: -11 },
  "zone-delivery-4": { x: -60, z: 29 },
  "zone-delivery-5": { x: -20, z: 69 },
  "zone-delivery-6": { x: 20, z: 69 },
  "zone-delivery-7": { x: 60, z: -11 },
  "zone-delivery-8": { x: -60, z: -11 },
  "zone-delivery-9": { x: 60, z: 69 },
};
type Msg = { t: string; [key: string]: unknown };
type Parcel = { id: string; tn: string; zone: string; name: string; w: number; v: number; cod: number };

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hello = (n: number, name: string) => ({ t: "hello", v: 1, playerId: id(n), secret: String(n).repeat(32), name });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Baki COD: wang kertas RM20/50/100 terkecil ≥ jumlah, tolak jumlah (salinan `codChange`). */
const change = (cod: number) => Math.round(((cod <= 20 ? 20 : cod <= 50 ? 50 : 100) - cod) * 100) / 100;

async function client(code: string) {
  const url = `${ONLINE.replace(/^http/, "ws")}/bilik/${code}`;
  const ws = new WebSocket(url, { headers: { Origin: ORIGIN } } as unknown as string[]);
  const inbox: Msg[] = [];
  const all: Msg[] = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(String(e.data)) as Msg;
    inbox.push(m);
    all.push(m);
  });
  await new Promise<void>((ok, fail) => {
    ws.addEventListener("open", () => ok());
    ws.addEventListener("error", () => fail(new Error(`WebSocket gagal: ${url}`)));
  });
  let seq = 0;
  let last = { x: 0, z: 0 };
  const api = {
    send: (m: object) => ws.send(JSON.stringify(m)),
    close: () => ws.close(1000),
    all,
    async next(match: (m: Msg) => boolean, timeout = 5000): Promise<Msg> {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        const i = inbox.findIndex(match);
        if (i >= 0) return inbox.splice(0, i + 1)[i];
        await sleep(25);
      }
      throw new Error(`Tiada mesej sepadan dalam ${timeout} ms; peti: ${JSON.stringify(inbox).slice(0, 2000)}`);
    },
    pos(x: number, z: number, vk = "motor") {
      seq++;
      last = { x, z };
      api.send({ t: "pos", x, z, h: 0, vk, s: 0, seq });
    },
    /** Bergerak secara munasabah (motor ≤ 40 m setiap 1.1 s) ke (x, z); tiada `fix` dibenarkan. */
    async travel(x: number, z: number, vk = "motor") {
      for (;;) {
        const d = Math.hypot(x - last.x, z - last.z);
        if (d === 0) break;
        const k = Math.min(1, 40 / d);
        await sleep(1100);
        api.pos(last.x + (x - last.x) * k, last.z + (z - last.z) * k, vk);
      }
      await sleep(300);
      expect(
        all.filter((m) => m.t === "fix"),
        "pelayan menolak perjalanan munasabah",
      ).toEqual([]);
    },
    act: (m: object) => api.send({ t: "act", ...m }),
    result: (a: string, timeout?: number) => api.next((m) => m.t === "result" && m.a === a, timeout),
  };
  return api;
}

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Pelayan bilik tidak hidup di ${ONLINE}`).toBe(200);
});

test("Worker: kolam bilik, siapa cepat, hantar + COD disahkan pelayan, papan, lepas dan keluar", async ({
  request,
  isMobile,
}) => {
  test.skip(isMobile, "tiada pelayar: sekali sahaja");
  test.setTimeout(90_000);
  const res = await request.post(`${ONLINE}/bilik`, { headers: { Origin: ORIGIN } });
  expect(res.status()).toBe(201);
  const { code } = (await res.json()) as { code: string };

  // Masuk: welcome, kemudian pool (10 parsel) dan board.
  const a = await client(code);
  a.send(hello(1, "Ali"));
  await a.next((m) => m.t === "welcome");
  const pool0 = (await a.next((m) => m.t === "pool")).p as Parcel[];
  expect(pool0).toHaveLength(10);
  expect(Object.keys(ZONES)).toEqual(expect.arrayContaining([...new Set(pool0.map((p) => p.zone))]));
  expect((await a.next((m) => m.t === "board")).p).toEqual([[id(1), 0, 500]]);

  const b = await client(code);
  b.send(hello(2, "Siti"));
  await b.next((m) => m.t === "welcome");
  expect(((await b.next((m) => m.t === "pool")).p as Parcel[]).map((p) => p.id)).toEqual(pool0.map((p) => p.id));
  await b.next((m) => m.t === "board");
  expect((await a.next((m) => m.t === "board")).p).toEqual(
    expect.arrayContaining([
      [id(1), 0, 500],
      [id(2), 0, 500],
    ]),
  );

  // Kedua-dua pemain ke meja gudang secara munasabah.
  a.pos(0, 0);
  b.pos(0, 0);
  await Promise.all([a.travel(DESK.x, DESK.z), b.travel(DESK.x, DESK.z)]);

  // A memuat parsel COD (jika ada) dengan E-Skuter; B menerima kolam tanpa parsel itu.
  // Premis 24 jam: alamat lain menolak serahan pada syif malam, dan jam pelayan boleh berada di mana-mana.
  const buka = pool0.filter((p) => ["zone-delivery-1", "zone-delivery-5", "zone-delivery-8"].includes(p.zone));
  expect(buka.length).toBeGreaterThanOrEqual(3);
  const mine = buka.find((p) => p.cod > 0) ?? buka[0];
  a.act({ a: "load", id: mine.id, vm: "gen-2-matic" });
  expect(await a.result("load")).toMatchObject({ id: mine.id, ok: true, money: 500, xp: 0 });
  const poolB = (await b.next((m) => m.t === "pool")).p as Parcel[];
  expect(poolB.some((p) => p.id === mine.id)).toBe(false);

  // Siapa cepat: B cuba parsel yang sama.
  b.act({ a: "load", id: mine.id, vm: "gen-2-matic" });
  expect(await b.result("load")).toMatchObject({ ok: false, e: "diambil" });

  // Hantar dari gudang → jauh.
  a.act({ a: "deliver", id: mine.id, change: change(mine.cod) });
  expect(await a.result("deliver")).toMatchObject({ ok: false, e: "jauh" });

  // A memandu ke pintu alamat; masih di atas motor → turun.
  const door = ZONES[mine.zone];
  await a.travel(door.x, door.z);
  a.act({ a: "deliver", id: mine.id, change: change(mine.cod) });
  expect(await a.result("deliver")).toMatchObject({ ok: false, e: "turun" });

  // Turun (pos berjalan kaki di tempat sama).
  await sleep(300);
  a.pos(door.x, door.z, "kaki");
  await sleep(300);
  if (mine.cod > 0) {
    a.act({ a: "deliver", id: mine.id, change: Math.min(100, change(mine.cod) + 1) });
    expect(await a.result("deliver")).toMatchObject({ ok: false, e: "baki" });
  }
  a.act({ a: "deliver", id: mine.id, change: change(mine.cod) });
  const done = await a.result("deliver");
  expect(done).toMatchObject({ id: mine.id, ok: true });
  const reward = done.reward as number;
  const siang = [3, 4, 5, 6, 7, 8];
  expect([...siang, ...siang.map((rm) => rm * 1.5)]).toContain(reward);
  expect(done.money).toBe(500 + reward);
  expect(done.xpReward as number).toBeGreaterThanOrEqual(25);
  expect(done.xp).toBe(done.xpReward);
  // Papan dikemas kini untuk pemain lain.
  const has = (m: Msg, parcel: string) => m.t === "pool" && (m.p as Parcel[]).some((p) => p.id === parcel);
  const board = await b.next(
    (m) => m.t === "board" && (m.p as [string, number, number][]).some((e) => e[0] === id(1) && e[1] === 1),
  );
  expect((board.p as [string, number, number][]).find((e) => e[0] === id(1))).toEqual([id(1), 1, 500 + reward]);

  // B memuat, kemudian lepas: parsel kembali ke kolam (A menerima pool yang mengandunginya).
  const first = poolB.find((p) => p.id !== mine.id) as Parcel;
  b.act({ a: "load", id: first.id, vm: "van-kargo" });
  expect(await b.result("load")).toMatchObject({ ok: true });
  await a.next((m) => m.t === "pool" && !has(m, first.id));
  b.act({ a: "drop" });
  expect(await b.result("drop")).toMatchObject({ ok: true, money: 500 });
  await a.next((m) => has(m, first.id));

  // B memuat semula lalu menutup soket: muatan kembali ke kolam untuk A.
  b.act({ a: "load", id: first.id, vm: "van-kargo" });
  expect(await b.result("load")).toMatchObject({ ok: true });
  await a.next((m) => m.t === "pool" && !has(m, first.id));
  b.close();
  await a.next((m) => has(m, first.id));
  await expect.poll(() => a.all.some((m) => m.t === "leave" && m.id === id(2))).toBe(true);

  // Tiada mesej result atau pool bocor kepada pemain lain: result hanya kepada pelaku.
  expect(b.all.filter((m) => m.t === "result").every((m) => ["load", "drop"].includes(m.a as string))).toBe(true);
  expect(a.all.filter((m) => m.t === "result").every((m) => ["load", "deliver"].includes(m.a as string))).toBe(true);
  a.close();
});
