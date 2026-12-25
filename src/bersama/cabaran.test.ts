import { describe, expect, it } from "vitest";
import {
  BILANGAN_PETI,
  CabaranMemori,
  KIRAAN_MS,
  type PapanCabaran,
  hariCabaran,
  masaMinimum,
  petiHari,
  tamatCabaran,
  urusCabaran,
} from "./cabaran";
import { PemainKekal } from "./pemain-kekal";

const KINI = Date.parse("2026-12-25T10:00:00+08:00");
const HARI = hariCabaran(KINI);
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const secret = (n: number) => String(n).padStart(32, "0");

function pelayan() {
  const stor = new CabaranMemori();
  const pemain = new Map<string, PemainKekal>();
  const buka = async (x: string, hash: string) => {
    if (!pemain.has(x)) pemain.set(x, new PemainKekal(undefined, () => {}));
    return pemain.get(x)?.buka(hash) ?? null;
  };
  return (badan: object, now: number) => urusCabaran(stor, { buka }, JSON.stringify(badan), now);
}
const lumba = async (hantar: ReturnType<typeof pelayan>, n: number, ms: number, berlalu = ms + KIRAAN_MS + 400) => {
  const akaun = { playerId: id(n), secret: secret(n) };
  const mula = await hantar({ aksi: "mula", ...akaun }, KINI);
  const { larian } = mula.isi as { larian: string };
  return hantar({ aksi: "tamat", ...akaun, nama: `Ali ${n}`, larian, ms }, KINI + berlalu);
};

describe("laluan harian", () => {
  it("sama sepanjang hari Malaysia dan bertukar pada tengah malam", () => {
    const malam = Date.parse("2026-12-25T23:59:59+08:00");
    expect(hariCabaran(malam)).toBe(HARI);
    expect(hariCabaran(malam + 1000)).toBe(HARI + 1);
    expect(tamatCabaran(KINI)).toBe(malam + 1000);
    expect(petiHari(HARI)).toEqual(petiHari(HARI));
  });

  it("memberi lima alamat berlainan yang boleh disiapkan dalam masa munasabah, setiap hari setahun", () => {
    const set = new Set<string>();
    for (let h = HARI; h < HARI + 365; h++) {
      const peti = petiHari(h).map((p) => p.id);
      expect(new Set(peti).size).toBe(BILANGAN_PETI);
      set.add([...peti].sort().join());
      expect(masaMinimum(h)).toBeGreaterThan(25_000);
      expect(masaMinimum(h)).toBeLessThan(90_000);
    }
    expect(set.size).toBeGreaterThan(30);
  });
});

describe("papan cabaran", () => {
  const cukup = Math.ceil(masaMinimum(HARI)) + 20_000;

  it("menyusun masa terpantas dan menyimpan rekod terbaik setiap pemain", async () => {
    const hantar = pelayan();
    await lumba(hantar, 1, cukup + 5_000);
    await lumba(hantar, 2, cukup);
    await lumba(hantar, 1, cukup + 9_000);
    const { status, isi } = await hantar({ aksi: "baca", playerId: id(1) }, KINI);
    expect(status).toBe(200);
    const papan = isi as PapanCabaran;
    expect(papan.atas).toEqual([
      { nama: "Ali 2", ms: cukup },
      { nama: "Ali 1", ms: cukup + 5_000 },
    ]);
    expect(papan.saya).toEqual({ nama: "Ali 1", ms: cukup + 5_000, tempat: 2 });
    expect((await hantar({ aksi: "baca" }, KINI + 24 * 3_600_000)).isi).toMatchObject({ atas: [], saya: null });
  });

  it("menolak masa yang mustahil, tidak sepadan dengan jam pelayan, atau larian yang diulang", async () => {
    const hantar = pelayan();
    expect((await lumba(hantar, 1, masaMinimum(HARI) - 1_000)).status).toBe(422);
    expect((await lumba(hantar, 1, cukup, cukup)).status).toBe(422);
    expect((await lumba(hantar, 1, cukup, cukup + 60_000)).status).toBe(422);
    const akaun = { playerId: id(1), secret: secret(1) };
    const { larian } = (await hantar({ aksi: "mula", ...akaun }, KINI)).isi as { larian: string };
    const tamat = { aksi: "tamat", ...akaun, nama: "Ali", larian, ms: cukup };
    expect((await hantar(tamat, KINI + cukup + KIRAAN_MS)).status).toBe(200);
    expect((await hantar(tamat, KINI + cukup + KIRAAN_MS)).status).toBe(400);
  });

  it("menolak kunci yang salah, larian orang lain dan badan rosak", async () => {
    const hantar = pelayan();
    const { larian } = (await hantar({ aksi: "mula", playerId: id(1), secret: secret(1) }, KINI)).isi as {
      larian: string;
    };
    expect((await hantar({ aksi: "mula", playerId: id(1), secret: secret(2) }, KINI)).status).toBe(403);
    const curi = { aksi: "tamat", playerId: id(2), secret: secret(2), nama: "Siti", larian, ms: cukup };
    expect((await hantar(curi, KINI + cukup + KIRAAN_MS)).status).toBe(400);
    for (const b of [{}, { aksi: "mula" }, { aksi: "tamat", playerId: "x" }])
      expect((await hantar(b, KINI)).status).toBe(400);
  });
});
