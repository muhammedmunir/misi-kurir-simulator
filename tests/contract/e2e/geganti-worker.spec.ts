/**
 * E2E Pelan 047b (Pindaan 4) — geganti kedudukan melalui Worker + Durable Object sebenar, tanpa pelayar.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Dijalankan oleh `playwright.online.config.ts` sahaja (GitHub Actions Ubuntu, `wrangler dev --env dev`).
 * Runner tanpa GPU tidak mampu melukis bandar 3D untuk dua pelayar (larian 49023146505: satu bingkai ~15 s),
 * jadi laluan DO untuk `pos`/`snap`/`fix`/`leave` diuji terus dengan dua WebSocket Node. Aliran 3D dua pemain
 * diuji secara tempatan oleh `main-bersama-bandar.spec.ts` dengan pelayan bilik tiruan.
 */
import { expect, test } from "@playwright/test";

const ONLINE = process.env.MKS_ONLINE_URL ?? "http://127.0.0.1:8787";
const ORIGIN = "http://127.0.0.1:5181"; // DEV_ORIGINS=1 membenarkan http://127.0.0.1:<port>
type Msg = { t: string; [key: string]: unknown };

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hello = (n: number, name: string) => ({ t: "hello", v: 1, playerId: id(n), secret: String(n).repeat(32), name });
const pos = (x: number, z: number, seq: number) => ({ t: "pos", x, z, h: 0, vk: "kaki", s: 0, seq });

async function client(code: string) {
  const url = `${ONLINE.replace(/^http/, "ws")}/bilik/${code}`;
  // WebSocket Node (undici) menerima `headers`; Worker menolak sambungan tanpa Origin yang dibenarkan.
  const ws = new WebSocket(url, { headers: { Origin: ORIGIN } } as unknown as string[]);
  const inbox: Msg[] = [];
  let closed = false;
  ws.addEventListener("message", (e) => inbox.push(JSON.parse(String(e.data)) as Msg));
  ws.addEventListener("close", () => {
    closed = true;
  });
  await new Promise<void>((ok, fail) => {
    ws.addEventListener("open", () => ok());
    ws.addEventListener("error", () => fail(new Error(`WebSocket gagal: ${url}`)));
  });
  return {
    send: (m: object) => ws.send(JSON.stringify(m)),
    close: () => ws.close(1000),
    isClosed: () => closed,
    /** Tunggu mesej pertama yang sepadan (dan buang mesej sebelumnya daripada peti). */
    async next(match: (m: Msg) => boolean, timeout = 5000): Promise<Msg> {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        const i = inbox.findIndex(match);
        if (i >= 0) return inbox.splice(0, i + 1)[i];
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error(`Tiada mesej sepadan dalam ${timeout} ms; peti: ${JSON.stringify(inbox)}`);
    },
    /** Semua mesej jenis `t` yang diterima dalam `ms` berikutnya. */
    async during(t: string, ms: number): Promise<Msg[]> {
      await new Promise((r) => setTimeout(r, ms));
      return inbox.filter((m) => m.t === t);
    },
    clear: () => inbox.splice(0),
  };
}

async function newRoom(request: import("@playwright/test").APIRequestContext) {
  const res = await request.post(`${ONLINE}/bilik`, { headers: { Origin: ORIGIN } });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { code: string }).code;
}

test.beforeAll(async ({ request }) => {
  const res = await request.get(`${ONLINE}/sihat`);
  expect(res.status(), `Worker tempatan tidak hidup di ${ONLINE}`).toBe(200);
});

test("Worker: snap dalam radius, fix untuk lompatan, leave memadam", async ({ request, isMobile }) => {
  test.skip(isMobile, "tanpa pelayar: sekali sahaja");
  const code = await newRoom(request);
  const a = await client(code);
  a.send(hello(1, "Ali"));
  await a.next((m) => m.t === "welcome");
  const b = await client(code);
  b.send(hello(2, "Siti"));
  await b.next((m) => m.t === "welcome");
  await a.next((m) => m.t === "join");

  // A dahulu: B belum ada kedudukan, jadi tiada snap kepada B.
  a.send(pos(0, 0, 0));
  expect(await b.during("snap", 400)).toEqual([]);

  // B masuk: A menerima snap B.
  b.send(pos(1, 0, 0));
  const snapB = await a.next((m) => m.t === "snap");
  expect(snapB.p).toEqual([[id(2), 1, 0, 0, "kaki", 0]]);

  // A bergerak munasabah: B menerima kedudukan baharu (dibundarkan 0.1 m).
  await new Promise((r) => setTimeout(r, 300));
  a.send(pos(1.04, 1.26, 1));
  const snapA = await b.next((m) => m.t === "snap" && JSON.stringify(m.p).includes("1.3"));
  expect(snapA.p).toEqual([[id(1), 1, 1.3, 0, "kaki", 0]]);

  // Lompatan: A menerima fix ke garis dasar, B tidak menerima apa-apa.
  b.clear();
  a.send(pos(140, 0, 2));
  expect(await a.next((m) => m.t === "fix")).toEqual({ t: "fix", x: 1, z: 1.3, h: 0 });
  expect(await b.during("snap", 500)).toEqual([]);

  // Kedudukan pertama jauh dari tempat mula: fix ke ONLINE_SPAWN.
  const c = await client(code);
  c.send(hello(3, "Chong"));
  await c.next((m) => m.t === "welcome");
  c.send(pos(100, 0, 0));
  expect(await c.next((m) => m.t === "fix")).toEqual({ t: "fix", x: 0, z: 0, h: 0 });

  // pos tidak sah: ralat mesej dan sambungan ditutup.
  c.send({ ...pos(0, 0, 1), vk: "kapal" });
  expect(await c.next((m) => m.t === "err")).toEqual({ t: "err", code: "mesej" });
  await expect.poll(() => c.isClosed()).toBe(true);

  // A keluar: B menerima leave.
  b.clear();
  a.close();
  expect(await b.next((m) => m.t === "leave" && m.id === id(1))).toEqual({ t: "leave", id: id(1) });
  b.close();
});
