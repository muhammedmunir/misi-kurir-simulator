/** SQL pelayan (papan pendahulu dan maklum balas) dijalankan pada SQLite sebenar daripada Node. */
import { HAD_MAKLUM, type MaklumBalas, SIMPAN_MAKLUM_MS } from "@/bersama/maklum-kekal";
import { BARIS_PAPAN, type Catatan, type Mod, type Papan, PapanMemori } from "@/bersama/papan";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Maklum } from "../server/src/maklum";
import { PapanPendahulu } from "../server/src/papan";

const JAM = 3_600_000;
const MINGGU = 7 * 24 * JAM;
const ISNIN = Date.parse("2026-12-21T00:00:00+08:00");
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

afterEach(() => vi.useRealTimers());

function konteks() {
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const db = new DatabaseSync(":memory:");
  const penggera: { masa: number | null } = { masa: null };
  const exec = (q: string, ...nilai: (string | number | null)[]) => {
    if (!nilai.length && q.includes(";")) return db.exec(q);
    const baris = db.prepare(q).all(...nilai);
    return { toArray: () => baris.map((b) => ({ ...b })), one: () => baris[0] };
  };
  return {
    penggera,
    storage: {
      sql: { exec },
      setAlarm: async (masa: number) => {
        penggera.masa = masa;
      },
      deleteAlarm: async () => {
        penggera.masa = null;
      },
    },
  };
}

type Uji = { catat(c: Catatan): void; padam(id: string): void; baca(id: string | null, mod?: Mod): Papan };

function memori(): Uji {
  const papan = new PapanMemori();
  return {
    catat: (c) => papan.catat(c, Date.now()),
    padam: (x) => papan.padam(x),
    baca: (x, mod) => papan.baca(x, Date.now(), mod),
  };
}

/** Kelas Worker sebenar, dengan SQLite sebenar daripada Node. */
const worker = async (): Promise<Uji> => new PapanPendahulu(konteks() as never, {}) as unknown as Uji;

describe.each([
  ["pelayan tiruan", async () => memori()],
  ["Worker", worker],
])("papan pada %s", (_nama, bina) => {
  it("mengumpul, menyusun, bermula semula setiap minggu dan boleh dipadam", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: ISNIN + JAM });
    const papan = await bina();
    expect(papan.baca(null)).toEqual({
      minggu: [],
      semua: [],
      saya: { minggu: null, semua: null },
      tamat: ISNIN + MINGGU,
    });
    papan.catat({ id: id(1), nama: "Aina", wang: 20 });
    papan.catat({ id: id(2), nama: "Zul", wang: 15 });
    papan.catat({ id: id(2), nama: "Zul Baru", wang: 15 });
    papan.catat({ id: id(3), nama: "Mei", wang: 20 });
    const awal = papan.baca(id(3));
    expect(awal.minggu[0]).toEqual({ nama: "Zul Baru", wang: 30, serahan: 2 });
    // Skor seri berkongsi tempat kedua.
    expect(awal.saya.minggu).toEqual({ nama: "Mei", wang: 20, serahan: 1, tempat: 2 });
    expect(papan.baca(id(1)).saya.semua?.tempat).toBe(2);
    expect(JSON.stringify(awal)).not.toContain(id(3));

    vi.setSystemTime(ISNIN + MINGGU);
    papan.catat({ id: id(1), nama: "Aina", wang: 5 });
    const depan = papan.baca(id(2));
    expect(depan.minggu).toEqual([{ nama: "Aina", wang: 5, serahan: 1 }]);
    expect(depan.saya).toEqual({ minggu: null, semua: { nama: "Zul Baru", wang: 30, serahan: 2, tempat: 1 } });
    expect(depan.semua.map((s) => [s.nama, s.wang])).toEqual([
      ["Zul Baru", 30],
      ["Aina", 25],
      ["Mei", 20],
    ]);

    papan.padam(id(2));
    expect(papan.baca(id(2)).saya.semua).toBeNull();
    expect(papan.baca(null).semua).toHaveLength(2);
  });

  it("mengasingkan solo daripada main bersama, dan jumlahnya sepadan", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: ISNIN + JAM });
    const papan = await bina();
    papan.catat({ id: id(1), nama: "Aina", wang: 90, serahan: 9, solo: true });
    papan.catat({ id: id(1), nama: "Aina", wang: 10 });
    papan.catat({ id: id(2), nama: "Zul", wang: 40 });
    const baris = (mod?: Mod) => papan.baca(id(1), mod).minggu.map((s) => [s.nama, s.wang, s.serahan]);
    expect(baris()).toEqual([
      ["Aina", 100, 10],
      ["Zul", 40, 1],
    ]);
    expect(baris("solo")).toEqual([["Aina", 90, 9]]);
    expect(baris("bersama")).toEqual([
      ["Zul", 40, 1],
      ["Aina", 10, 1],
    ]);
    expect(papan.baca(id(1), "bersama").saya.semua?.tempat).toBe(2);
    expect(papan.baca(id(2), "solo").saya).toEqual({ minggu: null, semua: null });

    vi.setSystemTime(ISNIN + MINGGU);
    papan.catat({ id: id(1), nama: "Aina", wang: 7, serahan: 1, solo: true });
    expect(baris("solo")).toEqual([["Aina", 7, 1]]);
    expect(papan.baca(null, "solo").semua[0]).toMatchObject({ wang: 97, serahan: 10 });
  });

  it("menghantar baris teratas sahaja tetapi tetap memberi kedudukan pemain di bawahnya", async () => {
    const papan = await bina();
    for (let i = 1; i <= BARIS_PAPAN + 5; i++) papan.catat({ id: id(i), nama: `Pemain ${i}`, wang: i });
    const p = papan.baca(id(1));
    expect(p.semua).toHaveLength(BARIS_PAPAN);
    expect(p.minggu).toHaveLength(BARIS_PAPAN);
    expect(p.saya.semua?.tempat).toBe(BARIS_PAPAN + 5);
    expect(p.saya.minggu?.tempat).toBe(BARIS_PAPAN + 5);
  });
});

describe("maklum balas pada Worker", () => {
  const entri = (n: number, createdAt: number): MaklumBalas => ({
    id: `m${n}`,
    createdAt,
    appVersion: "ujian",
    scene: "menu",
    rating: 3,
    confusion: [],
    note: `Nota ${n}`,
    gameMinutes: null,
    deliveries: null,
  });

  it("menyimpan sekali bagi setiap id, memadam satu entri dan luput selepas 12 bulan", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: ISNIN });
    const ctx = konteks();
    const maklum = new Maklum(ctx as never, {});
    await maklum.tambah(entri(1, ISNIN));
    await maklum.tambah({ ...entri(1, ISNIN), note: "ulangan" });
    await maklum.tambah(entri(2, ISNIN + JAM));
    expect(maklum.senarai().map((e) => e.note)).toEqual(["Nota 2", "Nota 1"]);
    expect(ctx.penggera.masa).toBe(ISNIN + SIMPAN_MAKLUM_MS);

    vi.setSystemTime(ISNIN + SIMPAN_MAKLUM_MS);
    await maklum.alarm();
    expect(maklum.senarai().map((e) => e.id)).toEqual(["m2"]);
    expect(ctx.penggera.masa).toBe(ISNIN + JAM + SIMPAN_MAKLUM_MS);
    await maklum.padam("m2");
    expect(maklum.senarai()).toEqual([]);
    expect(ctx.penggera.masa).toBeNull();
  });

  it("membuang entri paling lama apabila had dilepasi", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: ISNIN });
    const ctx = konteks();
    const maklum = new Maklum(ctx as never, {});
    for (let i = 0; i < HAD_MAKLUM; i++)
      ctx.storage.sql.exec("INSERT INTO maklum (id, masa, isi) VALUES (?, ?, ?)", `x${i}`, ISNIN + i, "{}");
    await maklum.tambah(entri(9, ISNIN + HAD_MAKLUM));
    expect(maklum.senarai()).toHaveLength(HAD_MAKLUM);
    expect(ctx.storage.sql.exec("SELECT id FROM maklum WHERE id = ?", "x0")?.toArray()).toEqual([]);
  });
});
