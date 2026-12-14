/**
 * E2E Pelan 049 — tahan muatan + kedudukan semasa putus sambungan, dan `lobi`, melalui Worker + Durable Object
 * sebenar, tanpa pelayar.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan oleh `playwright.online.config.ts` (GitHub Actions, `wrangler dev --env dev`) dan
 * `playwright.online-tempatan.config.ts` (pelayan tiruan `scripts/bilik-tiruan.ts`), desktop sahaja.
 *
 * Dituntut (lihat `src/__contract__/049-sambung-semula.test.ts`):
 * - setiap `welcome` diikuti `held` (muatan pemain itu) kepada soket itu sahaja;
 * - soket ditutup dengan kod selain 1000 → muatan dan kedudukan pemain ditahan `HOLD_MS` (tiada `pool`
 *   kepada pemain lain); `hello` semula dalam tempoh → `held` memuatkan parsel dan kedudukan dipulihkan;
 * - `{ t: "act", a: "lobi" }` → `result` ok, muatan kembali ke kolam, kedudukan dipadam (pos seterusnya
 *   diuji dengan radius titik mula).
 * Kod tutup 1000 kekal seperti 048 (muatan terus ke kolam) — diuji oleh `penghantaran-worker.spec.ts`.
 */
import { expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const ORIGIN = "http://127.0.0.1:5181";
const DESK = { x: 20, z: 21 };
/** Titik > 40 m dari titik mula (0, 0): tanpa kedudukan dipulihkan, pos pertama di sini dibetulkan pelayan. */
const FAR = { x: 60, z: 29 };
type Msg = { t: string; [key: string]: unknown };
type Parcel = { id: string; tn: string; zone: string; name: string; w: number; v: number; cod: number };

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hello = (n: number, name: string) => ({ t: "hello", v: 1, playerId: id(n), secret: String(n).repeat(32), name });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const has = (m: Msg, parcel: string) => m.t === "pool" && (m.p as Parcel[]).some((p) => p.id === parcel);

async function client(code: string, start = { seq: 0, x: 0, z: 0 }) {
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
  let { seq } = start;
  let last = { x: start.x, z: start.z };
  const api = {
    send: (m: object) => ws.send(JSON.stringify(m)),
    /** Kod 1000 = keluar bersih; kod 4000 = putus tidak bersih (rangkaian hilang). */
    close: (code = 1000) => ws.close(code),
    all,
    get seq() {
      return seq;
    },
    get last() {
      return last;
    },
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

test("Worker: putus tidak bersih menahan muatan + kedudukan, sambung semula memulihkan, lobi melepaskan", async ({
  request,
  isMobile,
}) => {
  test.skip(isMobile, "tiada pelayar: sekali sahaja");
  test.setTimeout(90_000);
  const res = await request.post(`${ONLINE}/bilik`, { headers: { Origin: ORIGIN } });
  expect(res.status()).toBe(201);
  const { code } = (await res.json()) as { code: string };

  // Masuk: welcome → held kosong (soket sendiri sahaja) → pool.
  const a = await client(code);
  a.send(hello(1, "Ali"));
  await a.next((m) => m.t === "welcome");
  expect((await a.next((m) => m.t === "held")).p).toEqual([]);
  const pool0 = (await a.next((m) => m.t === "pool")).p as Parcel[];

  const b = await client(code);
  b.send(hello(2, "Siti"));
  await b.next((m) => m.t === "welcome");
  expect((await b.next((m) => m.t === "held")).p).toEqual([]);

  // A ke meja, muat parsel paling ringan dengan E-Skuter, kemudian ke titik jauh dari titik mula.
  a.pos(0, 0);
  await a.travel(DESK.x, DESK.z);
  const mine = [...pool0].sort((x, y) => x.w - y.w)[0];
  a.act({ a: "load", id: mine.id, vm: "gen-2-matic" });
  expect(await a.result("load")).toMatchObject({ id: mine.id, ok: true });
  await b.next((m) => m.t === "pool" && !has(m, mine.id));
  await a.travel(FAR.x, FAR.z);
  a.pos(FAR.x, FAR.z, "kaki");
  await sleep(300);

  // Rangkaian A hilang (kod 4000): B menerima leave, tetapi parsel TIDAK kembali ke kolam.
  const { seq } = a;
  a.close(4000);
  const mark = b.all.length;
  await b.next((m) => m.t === "leave" && m.id === id(1));
  await sleep(2000);
  expect(b.all.slice(mark).some((m) => has(m, mine.id))).toBe(false);
  expect(a.all.filter((m) => m.t === "held" && (m.p as Parcel[]).length > 0)).toEqual([]);

  // A kembali dalam tempoh tahan: held memuatkan parsel; kedudukan dipulihkan (pos di FAR tanpa fix).
  const a2 = await client(code, { seq, ...FAR });
  a2.send(hello(1, "Ali"));
  await a2.next((m) => m.t === "welcome");
  expect(((await a2.next((m) => m.t === "held")).p as Parcel[]).map((p) => p.id)).toEqual([mine.id]);
  expect(b.all.filter((m) => m.t === "held")).toHaveLength(1);
  a2.pos(FAR.x, FAR.z, "kaki");
  await sleep(1200);
  expect(
    a2.all.filter((m) => m.t === "fix"),
    "kedudukan tidak dipulihkan selepas sambung semula",
  ).toEqual([]);

  // Lobi: muatan kembali ke kolam untuk B; kedudukan dipadam → kemunculan di titik mula diterima serta-merta.
  a2.act({ a: "lobi" });
  expect(await a2.result("lobi")).toMatchObject({ ok: true, money: 500, xp: 0 });
  await b.next((m) => has(m, mine.id));
  a2.pos(0, 0, "kaki");
  await sleep(1200);
  expect(
    a2.all.filter((m) => m.t === "fix"),
    "kedudukan lama kekal selepas lobi",
  ).toEqual([]);

  a2.close();
  b.close();
});
