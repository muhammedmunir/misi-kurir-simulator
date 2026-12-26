/**
 * E2E O3 dan O4 melalui Worker dan Durable Object sebenar, tanpa pelayar. Ditulis oleh perancang.
 * Dijalankan oleh `playwright.online.config.ts` (GitHub Actions, `wrangler dev --env dev`) dan
 * `playwright.online-kekal.config.ts` (pelayan tiruan dengan `BILIK_KEKAL=1`).
 */
import { type APIRequestContext, expect, test } from "@playwright/test";
import { nomborHujungMinggu, tamatHujungMinggu } from "../../../src/bersama/hujung-minggu";

const ORIGIN = "http://127.0.0.1:5181";
type Msg = { t: string; [key: string]: unknown };
const larian = Date.now().toString(16).slice(-8).padStart(8, "0");
const hello = (n: number, secret = `${n}`.repeat(32)) => ({
  t: "hello",
  v: 1,
  playerId: `${larian}-0000-4000-8000-${String(n).padStart(12, "0")}`,
  secret,
  name: `Pemain ${n}`,
  look: "perempuan-hijau",
  kekal: true,
});

/** Ditetapkan oleh konfigurasi Playwright yang memulakan pelayan. */
const pelayan = () => process.env.MKS_KEKAL_URL ?? "";
/** Pelayan tiruan memberi XP kepada rekod baharu; Worker sebenar bermula dengan 0. */
const xpMula = () => Number(process.env.BILIK_XP_UJIAN ?? 0);

async function bilik(request: APIRequestContext, laluan = "/bilik"): Promise<string> {
  const res = await request.post(`${pelayan()}${laluan}`, { headers: { Origin: ORIGIN } });
  expect(res.ok(), `${laluan} ${res.status()}`).toBe(true);
  return (await res.json()).code;
}

async function sambung(code: string, mesej: object) {
  const url = `${pelayan().replace(/^http/, "ws")}/bilik/${code}`;
  const ws = new WebSocket(url, { headers: { Origin: ORIGIN } } as unknown as string[]);
  const peti: Msg[] = [];
  ws.addEventListener("message", (e) => peti.push(JSON.parse(String(e.data)) as Msg));
  await new Promise<void>((ok, gagal) => {
    ws.addEventListener("open", () => ok());
    ws.addEventListener("error", () => gagal(new Error(`WebSocket gagal: ${url}`)));
  });
  const hantar = (m: object) => ws.send(JSON.stringify(m));
  const terima = async (t: string) => {
    await expect.poll(() => peti.some((m) => m.t === t), { timeout: 5000, message: `mesej ${t}` }).toBe(true);
    return peti.splice(
      peti.findIndex((m) => m.t === t),
      1,
    )[0];
  };
  hantar(mesej);
  return { hantar, terima, tutup: () => ws.close(1000) };
}

test("rekod pemain kekal merentas bilik dan boleh dipulihkan dengan kod", async ({ request }) => {
  const a = await sambung(await bilik(request), hello(1));
  const profil = await a.terima("profil");
  expect(profil).toMatchObject({ xp: xpMula(), vehicles: ["basikal"], look: "perempuan-hijau" });
  a.hantar({ t: "kekal", a: "beli", id: "lori-kargo" });
  expect((await a.terima("tolak")).e).toBe("tahap");
  a.hantar({ t: "kekal", a: "kod" });
  const kod = (await a.terima("kod")).kod as string;
  a.tutup();

  const b = await sambung(await bilik(request), { ...hello(1), look: "lelaki-biru" });
  expect(await b.terima("profil")).toEqual(profil);
  b.tutup();

  const baharu = "a".repeat(32);
  const pulih = (k: string) =>
    request.post(`${pelayan()}/pemain/pulih`, {
      headers: { Origin: ORIGIN, "Content-Type": "text/plain" },
      data: JSON.stringify({ kod: k, secret: baharu }),
    });
  expect((await pulih("A".repeat(16))).status()).toBe(404);
  const res = await pulih(kod);
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ playerId: hello(1).playerId, look: "perempuan-hijau" });

  const code = await bilik(request);
  const lama = await sambung(code, hello(1));
  expect((await lama.terima("err")).code).toBe("kunci-salah");
  const c = await sambung(code, hello(1, baharu));
  expect(await c.terima("profil")).toEqual(profil);
  c.tutup();
});

test("dua pemain yang masuk bandar awam bertemu di bilik yang sama", async ({ request }) => {
  const satu = await bilik(request, "/awam");
  const a = await sambung(satu, hello(2));
  await a.terima("profil");
  expect(await bilik(request, "/awam")).toBe(satu);
  a.tutup();
});

test("Gotong-royong: jumlah kumulatif setiap kurier disimpan sekali dan dijumlahkan", async ({ request }) => {
  const minggu = nomborHujungMinggu(Date.now());
  const hantar = async (badan: object) => {
    const r = await request.post(`${pelayan()}/gotong`, { data: badan, headers: { Origin: ORIGIN } });
    return { status: r.status(), isi: await r.json() };
  };
  const asas = (await hantar({ minggu })).isi as { jumlah: number; kurier: number };
  const [satu, dua] = [crypto.randomUUID(), crypto.randomUUID()];
  await hantar({ minggu, id: satu, jumlah: 5 });
  await hantar({ minggu, id: satu, jumlah: 9 });
  await hantar({ minggu, id: satu, jumlah: 7 });
  const akhir = await hantar({ minggu, id: dua, jumlah: 999 });
  // Worker sebenar menutup sumbangan sehari selepas hujung minggu; pelayan tiruan sentiasa membukanya.
  const tutup = akhir.isi.jumlah === asas.jumlah && Date.now() >= tamatHujungMinggu(minggu) + 86_400_000;
  expect(akhir).toEqual({
    status: 200,
    isi: tutup ? asas : { minggu, jumlah: asas.jumlah + 9 + 60, kurier: asas.kurier + 2 },
  });
  expect((await hantar({ minggu })).isi).toEqual(akhir.isi);
  expect((await hantar({ minggu: minggu + 1 })).status).toBe(400);
});
