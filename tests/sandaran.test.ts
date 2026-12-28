/** Sandaran harian dari kelas Worker sebenar, melalui salinan berkunci, kembali ke Worker yang kosong. */
import { HARI_MS } from "@/bersama/kiraan";
import type { MaklumBalas } from "@/bersama/maklum-kekal";
import {
  type BahagianSandaran,
  type IsiSandaran,
  RSA_JANA,
  type TetapanSandaran,
  bacaTetapan,
  bukaSandaran,
  kunciSandaran,
} from "@/bersama/sandaran";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import pelayan from "../server/src/index";
import { Kiraan } from "../server/src/kiraan";
import { Maklum } from "../server/src/maklum";
import { PapanPendahulu } from "../server/src/papan";
import { Pemain } from "../server/src/pemain";
import { Penyokong } from "../server/src/penyokong";
import { Sandaran } from "../server/src/sandaran";

const JAM = 3_600_000;
const MULA = Date.parse("2026-12-25T12:00:00+08:00");
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PEMILIK = "ayat rahsia pemilik";
let tetapan: TetapanSandaran;
let peribadi: JsonWebKey;

beforeAll(async () => {
  const k = await crypto.subtle.generateKey(RSA_JANA, true, ["encrypt", "decrypt"]);
  peribadi = await crypto.subtle.exportKey("jwk", k.privateKey);
  const kunciAwam = await crypto.subtle.exportKey("jwk", k.publicKey);
  tetapan = { url: "https://kawan.test", kunciTerbit: "terbit", ruang: "u", kod: "kod", cap: "cap", kunciAwam };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Kelas = new (ctx: never, env: never) => object;
/** Ruang nama Durable Object dalam memori, dengan SQLite sebenar daripada Node. */
function ruang(Kelas: Kelas, env: object) {
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const objek = new Map<string, { o: never; kv: Map<string, unknown>; penggera: number | null }>();
  return {
    objek,
    idFromName: (nama: string) => nama,
    get(nama: string) {
      const ada = objek.get(nama);
      if (ada) return ada.o;
      const db = new DatabaseSync(":memory:");
      const kv = new Map<string, unknown>();
      const rekod = { o: undefined as never, kv, penggera: null as number | null };
      const exec = (q: string, ...nilai: (string | number | null)[]) => {
        if (!nilai.length && q.includes(";")) return db.exec(q);
        const baris = db.prepare(q).all(...nilai);
        return { toArray: () => baris.map((b) => ({ ...b })), one: () => baris[0] };
      };
      const storage = {
        sql: { exec },
        kv: {
          get: (k: string) => kv.get(k),
          put: (k: string, v: unknown) => kv.set(k, v),
          delete: (k: string) => kv.delete(k),
        },
        setAlarm: async (masa: number) => {
          rekod.penggera = masa;
        },
        deleteAlarm: async () => {
          rekod.penggera = null;
        },
      };
      rekod.o = new Kelas({ id: { name: nama }, storage } as never, env as never) as never;
      objek.set(nama, rekod);
      return rekod.o;
    },
  };
}
function dunia(rahsia = true) {
  const env: Record<string, unknown> = { ALLOWED_ORIGINS: "https://laman.test", KUNCI_PEMILIK: PEMILIK };
  if (rahsia) env.TETAPAN_SANDARAN = JSON.stringify(tetapan);
  const PEMAIN = ruang(Pemain, env);
  Object.assign(env, {
    PEMAIN,
    PAPAN: ruang(PapanPendahulu, env),
    MAKLUM: ruang(Maklum, env),
    KIRAAN: ruang(Kiraan, env),
    PENYOKONG: ruang(Penyokong, env),
    SANDARAN: ruang(Sandaran, env),
  });
  const satu = <T>(nama: string) => (env[nama] as { get(n: string): T }).get("semua");
  return {
    env,
    PEMAIN,
    pemain: (n: string) => PEMAIN.get(n) as Pemain,
    papan: satu<PapanPendahulu>("PAPAN"),
    maklum: satu<Maklum>("MAKLUM"),
    kiraan: satu<Kiraan>("KIRAAN"),
    penyokong: satu<Penyokong>("PENYOKONG"),
    sandaran: satu<Sandaran>("SANDARAN"),
    cron: () => pelayan.scheduled({} as never, env as never, {} as never),
    async penggera() {
      for (const o of PEMAIN.objek.values())
        if (o.penggera !== null) {
          o.penggera = null;
          await (o.o as Pemain).alarm();
        }
    },
  };
}
function serverKawan() {
  const diterima: BahagianSandaran[] = [];
  const keadaan = { status: 200 };
  vi.stubGlobal("fetch", async (alamat: string, init: RequestInit) => {
    expect(alamat).toBe("https://kawan.test/rest/v1/rpc/sandaran_api");
    const isi = JSON.parse(String(init.body)) as { kod: string; hantar: BahagianSandaran };
    expect(isi.kod).toBe("kod");
    if (keadaan.status === 200) diterima.push(isi.hantar);
    return new Response("{}", { status: keadaan.status });
  });
  return { diterima, keadaan };
}
const maklumBalas = { id: "m1", createdAt: MULA, note: "Jalan licin" } as MaklumBalas;

it("sandaran berkunci memulihkan pemain, papan, maklum balas dan kiraan ke Worker yang kosong", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MULA });
  const { diterima } = serverKawan();
  const lama = dunia();
  lama.pemain(id(1)).buka("hash-peranti");
  lama.pemain(id(1)).kredit({ resit: "r1", money: 40, xp: 10 });
  lama.pemain(id(1)).tetapkanKod("hash-kod");
  lama.pemain(id(1)).tetapkanGoogle("hash-google");
  lama.papan.catat({ id: id(1), nama: "Aina", wang: 40 });
  await lama.maklum.tambah(maklumBalas);
  lama.maklum.tandakan("m1", true);
  lama.kiraan.catat({ mod: "solo", telefon: true, hari: true, minggu: true, bulan: true, baharu: true });
  lama.penyokong.tambah("SK-7F3K-2Q9M");
  await lama.penggera();
  await lama.cron();
  expect(lama.sandaran.ringkas()).toEqual({ berjaya: MULA, ralat: null, bahagian: 1, had: 50, google: 1 });
  expect(JSON.stringify(diterima)).not.toMatch(/Aina|Jalan|hash-|0000-4000|7F3K/);

  const { isi } = await bukaSandaran(peribadi, "cap", diterima);
  const baharu = dunia();
  const pulih = (kunci: string) =>
    pelayan.fetch(
      new Request("https://p.test/pemilik/pulih", {
        method: "POST",
        headers: { Authorization: `Bearer ${encodeURIComponent(kunci)}`, "CF-Connecting-IP": "10.9.9.9" },
        body: JSON.stringify(isi),
      }) as never,
      baharu.env as never,
    );
  expect((await pulih("salah")).status).toBe(401);
  expect(await (await pulih(PEMILIK)).json()).toEqual({ pemain: 1 });
  expect(baharu.pemain(id(1)).buka("hash-peranti")).toMatchObject({ money: 540, xp: 10, delivered: 1 });
  expect(baharu.pemain("kod:hash-kod").pemilik()).toBe(id(1));
  expect(baharu.pemain("google:hash-google").pemilik()).toBe(id(1));
  expect(baharu.papan.senaraiPemilik()).toEqual(lama.papan.senaraiPemilik());
  expect(baharu.maklum.senarai()).toEqual(lama.maklum.senarai());
  expect(baharu.kiraan.ringkas()).toMatchObject({ jumlah: 1, hariIni: 1 });
  expect(baharu.penyokong.ringkas().kod).toEqual([{ kod: "SK-7F3K-2Q9M", masa: MULA }]);

  // Ulangan tidak menindih kemajuan yang lebih baharu.
  baharu.pemain(id(1)).kredit({ resit: "r2", money: 60, xp: 0 });
  expect(await (await pulih(PEMILIK)).json()).toEqual({ pemain: 0 });
  expect(baharu.pemain(id(1)).buka("hash-peranti")?.money).toBe(600);
});

it("rekod yang dipadam oleh pemain hilang dari sandaran seterusnya dan tidak boleh dipulihkan ke Worker yang sama", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MULA });
  const { diterima } = serverKawan();
  const d = dunia();
  d.pemain(id(1)).buka("a");
  d.pemain(id(2)).buka("b");
  await d.penggera();
  const rekod = JSON.parse(d.pemain(id(1)).salinan() ?? "");
  d.pemain(id(1)).padam("a");
  await d.penggera();
  await d.cron();
  expect((await bukaSandaran(peribadi, "cap", diterima)).isi.pemain.map((p) => p.id)).toEqual([id(2)]);
  expect(d.pemain(id(1)).pulihSandaran(rekod)).toBe(false);
});

it("dihantar sekali sehari, dicuba semula sejam selepas gagal, dan diam tanpa tetapan", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MULA });
  const { diterima, keadaan } = serverKawan();
  const d = dunia();
  keadaan.status = 500;
  await d.cron();
  expect(d.sandaran.status()).toEqual({ berjaya: null, ralat: "Server sandaran menjawab 500" });
  keadaan.status = 200;
  vi.setSystemTime(MULA + JAM);
  await d.cron();
  vi.setSystemTime(MULA + 2 * JAM);
  await d.cron();
  expect(diterima).toHaveLength(1);
  vi.setSystemTime(MULA + HARI_MS + JAM);
  await d.cron();
  expect(diterima).toHaveLength(2);
  await dunia(false).cron();
  expect(diterima).toHaveLength(2);
});

it("pemain dari sebelum sandaran wujud diambil melalui papan pendahulu", async () => {
  const { diterima } = serverKawan();
  const d = dunia();
  d.pemain(id(7)).buka("a");
  d.papan.catat({ id: id(7), nama: "Lama", wang: 5 });
  await d.cron();
  expect((await bukaSandaran(peribadi, "cap", diterima)).isi.pemain.map((p) => p.id)).toEqual([id(7)]);
});

it("salinan besar dipecah di bawah 64 KB; yang diubah, ditukar atau dipalsukan ditolak", async () => {
  const rawak = () =>
    [...crypto.getRandomValues(new Uint8Array(60_000))].map((b) => String.fromCharCode(b + 32)).join("");
  const isi: IsiSandaran = { pemain: [{ id: "x", rekod: rawak() }], skor: [], maklum: [], hari: [] };
  const a = await kunciSandaran(tetapan, "a", 1, isi);
  expect(a.length).toBeGreaterThan(1);
  for (const hantar of a) expect(JSON.stringify({ kod: "k".repeat(43), hantar }).length).toBeLessThan(63_000);
  expect(await bukaSandaran(peribadi, "cap", a)).toEqual({ masa: 1, isi });

  const b = await kunciSandaran(tetapan, "b", 2, isi);
  const gagal = (semua: BahagianSandaran[]) => expect(bukaSandaran(peribadi, "cap", semua)).rejects.toThrow();
  await gagal([a[0], b[1], ...a.slice(2)]);
  await gagal([a[1], a[0], ...a.slice(2)]);
  await gagal(a.slice(0, -1));
  const m = a[0].muatan;
  await gagal([{ ...a[0], muatan: m.slice(0, -8) + (m.at(-8) === "A" ? "B" : "A") + m.slice(-7) }, ...a.slice(1)]);
  const palsu = await kunciSandaran({ ...tetapan, cap: "teka" }, "a", 1, isi);
  await expect(bukaSandaran(peribadi, "cap", palsu)).rejects.toThrow("bukan daripada pelayan");
});

it("tetapan yang rosak atau tanpa HTTPS tidak dipakai", () => {
  expect(bacaTetapan(JSON.stringify(tetapan))).toEqual(tetapan);
  expect(bacaTetapan(JSON.stringify({ ...tetapan, url: "http://kawan.test" }))).toBeNull();
  expect(bacaTetapan("{")).toBeNull();
});

it("makluman SociaBuzz menyimpan kod sahaja, dan hanya laluan rahsia diterima", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MULA });
  const d = dunia();
  const minta = (laluan: string, init: RequestInit = {}) =>
    pelayan.fetch(new Request(`https://p.test${laluan}`, init) as never, d.env as never);
  const pemilik = { Authorization: `Bearer ${encodeURIComponent(PEMILIK)}`, "CF-Connecting-IP": "10.8.8.8" };
  const ringkas = async () => (await (await minta("/pemilik/ringkasan", { headers: pemilik })).json()).penyokong;
  const semak = async (kod: string) =>
    (
      await minta("/penyokong", {
        method: "POST",
        headers: { Origin: "https://laman.test" },
        body: JSON.stringify({ kod }),
      })
    ).json();
  // Ringkasan memerlukan senarai bilik awam, yang tidak diuji di sini.
  d.env.SENARAI = { idFromName: () => "x", get: () => ({ ringkas: async () => null }) };
  const badan = JSON.stringify({ name: "Ali Penuh", email: "ali@contoh.test", amount: 10, message: "sk-7f3k-2q9m" });

  const { laluan } = await ringkas();
  expect((await minta("/sumbangan/salah", { method: "POST", body: badan })).status).toBe(404);
  expect((await minta(laluan)).status).toBe(200);
  expect((await minta(`${laluan}0`)).status).toBe(404);
  expect(await semak("SK-7F3K-2Q9M")).toEqual({ penyokong: false });
  expect((await minta(laluan, { method: "POST", body: "x".repeat(20_000) })).status).toBe(413);
  expect((await ringkas()).terakhir).toBeNull();
  expect((await minta(laluan, { method: "POST", body: badan })).status).toBe(200);
  expect(await semak("SK-7F3K-2Q9M")).toEqual({ penyokong: true });
  expect(await ringkas()).toEqual({ laluan, terakhir: MULA, kod: [{ kod: "SK-7F3K-2Q9M", masa: MULA }] });
  expect(JSON.stringify(d.penyokong.sandar())).not.toMatch(/Ali|contoh/);

  // Pemilik boleh menambah dan membuang kod sendiri; orang lain tidak.
  const urus = async (method: string, kod: string, headers: Record<string, string> = pemilik) =>
    (await minta(`/pemilik/penyokong/${kod}`, { method, headers })).status;
  expect(await urus("PUT", "SK-AAAA-BBBB", {})).toBe(401);
  expect(await urus("PUT", "bukan-kod")).toBe(404);
  expect(await urus("PUT", "SK-AAAA-BBBB")).toBe(204);
  expect(await semak("SK-AAAA-BBBB")).toEqual({ penyokong: true });
  expect(await urus("DELETE", "SK-AAAA-BBBB")).toBe(204);
  expect(await semak("SK-AAAA-BBBB")).toEqual({ penyokong: false });
});
