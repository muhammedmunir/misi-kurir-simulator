import { describe, expect, it } from "vitest";
import { type LaporanSolo, bacaSelaras } from "./akaun";
import { SIMPANAN_MAKS, bacaSimpanan } from "./awan";
import { PemainKekal, type RekodPemain } from "./pemain-kekal";

const X = "11111111-1111-4111-8111-111111111111";
const Y = "22222222-2222-4222-8222-222222222222";
const solo = (x: Partial<LaporanSolo> = {}): LaporanSolo => ({
  salasilah: X,
  wang: 800,
  xp: 250,
  bersihWang: 800,
  bersihXp: 250,
  serahan: 10,
  hasil: 60,
  kenderaan: ["basikal"],
  ...x,
});
const simpanan = (x: object = {}, salasilah = X) => ({
  version: 1,
  savedAt: 5,
  career: { day: 6 },
  player: { name: "Aina", level: 4, money: 800, akaun: { salasilah, wang: 0, xp: 0 }, ...x },
});
const hantar = (asas: number, x: object = {}, salasilah = X) => {
  const hasil = bacaSimpanan(simpanan(x, salasilah), asas, salasilah);
  if (!hasil) throw new Error("simpanan ditolak");
  return hasil;
};
function pemain(google = true) {
  let rekod: RekodPemain | undefined;
  const p = new PemainKekal(undefined, (r) => {
    rekod = r;
  });
  p.buka("telefon");
  if (google) p.tetapkanGoogle("g");
  p.tambahPeranti("laptop");
  return { p, rekod: () => rekod };
}

describe("simpanan penuh dalam akaun", () => {
  it("peranti kedua membaca permainan yang disimpan oleh peranti pertama", () => {
    const { p } = pemain();
    expect(p.selaras("telefon", solo(), 9, hantar(0))).toMatchObject({ rev: 1 });
    const bacaan = p.bacaAwan("laptop", 0);
    expect(bacaan).toMatchObject({ rev: 1, ringkas: { nama: "Aina", hari: 6, tahap: 4, wang: 800, pada: 9 } });
    expect(JSON.parse((bacaan as { simpanan: string }).simpanan)).toEqual(simpanan());
    expect(p.bacaAwan("laptop", 1)).not.toHaveProperty("simpanan");
    expect(p.bacaAwan("telefon", 1)).toMatchObject({ sendiri: true });
    expect(p.bacaAwan("orang lain", 0)).toBeNull();
  });

  it("tulisan yang tidak melihat simpanan terkini ditolak tanpa mengubah apa-apa", () => {
    const { p, rekod } = pemain();
    p.selaras("telefon", solo(), 1, hantar(0));
    p.selaras("laptop", solo({ bersihWang: 900, wang: 900 }), 2, hantar(1, { money: 900 }));
    const sebelum = rekod();
    expect(p.selaras("telefon", solo({ bersihWang: 810 }), 3, hantar(1))).toMatchObject({
      konflik: { rev: 2, ringkas: { wang: 900 } },
    });
    expect(p.selaras("telefon", solo({ salasilah: Y, wang: 9_000 }), 3, hantar(0, {}, Y))).toHaveProperty("konflik");
    expect(rekod()).toBe(sebelum);
    // Selepas pemain memilih, `rev` yang dilihatnya membenarkan tulisan itu.
    expect(p.selaras("telefon", solo({ bersihWang: 810 }), 4, hantar(2))).toMatchObject({
      rev: 3,
      profil: { money: 810 },
    });
  });

  it("jawapan yang hilang tidak menyekat peranti yang sama, tetapi permainan lain tetap ditanya", () => {
    const { p } = pemain();
    p.selaras("telefon", solo(), 1, hantar(0));
    expect(p.selaras("telefon", solo(), 2, hantar(0))).toMatchObject({ rev: 2 });
    expect(p.selaras("telefon", solo({ salasilah: Y }), 3, hantar(0, {}, Y))).toHaveProperty("konflik");
  });

  it("akaun tanpa Google tidak menyimpan permainan, dan padam membuang semuanya", () => {
    const tetamu = pemain(false);
    expect(tetamu.p.selaras("telefon", solo(), 1, hantar(0))).not.toHaveProperty("rev");
    expect(tetamu.rekod()).not.toHaveProperty("awan");
    const { p } = pemain();
    p.selaras("telefon", solo(), 1, hantar(0));
    p.padam("telefon");
    expect(p.bacaAwan("laptop", 0)).toBe("dipadam");
    expect(p.selaras("laptop", solo(), 2, hantar(1))).toBe("dipadam");
  });

  it("dua peranti dengan salinan permainan yang sama tidak menggandakan wang atau papan", () => {
    const { p } = pemain();
    p.selaras("telefon", solo(), 0, hantar(0));
    p.kredit({ resit: "bilik", money: 100, xp: 0 });
    const laptop = p.selaras("laptop", solo({ bersihWang: 850, serahan: 15, hasil: 100 }), 100_000, hantar(1));
    expect(laptop).toMatchObject({ profil: { money: 950 }, papan: { serahan: 5, wang: 40 } });
    // Telefon memilih permainannya yang lebih lama: wang mengikut pilihan itu, papan tidak mengira semula.
    const telefon = p.selaras("telefon", solo({ bersihWang: 820, serahan: 12, hasil: 70 }), 200_000, hantar(2));
    expect(telefon).toMatchObject({ profil: { money: 920 }, papan: null });
    expect(p.selaras("telefon", solo({ bersihWang: 840, serahan: 15, hasil: 95 }), 300_000, hantar(3))).toMatchObject({
      profil: { money: 940 },
      papan: null,
    });
    expect(p.selaras("telefon", solo({ bersihWang: 850, serahan: 16, hasil: 108 }), 400_000, hantar(4))).toMatchObject({
      papan: { serahan: 1, wang: 8 },
    });
  });

  it("simpanan yang rosak, terlalu besar atau milik permainan lain ditolak", () => {
    expect(bacaSimpanan(simpanan(), 0, Y)).toBeNull();
    expect(bacaSimpanan(simpanan({ money: -1 }), 0, X)).toBeNull();
    expect(bacaSimpanan(simpanan({ level: "4" }), 0, X)).toBeNull();
    expect(bacaSimpanan(simpanan({ nota: "x".repeat(SIMPANAN_MAKS) }), 0, X)).toBeNull();
    expect(bacaSimpanan(simpanan(), -1, X)).toBeNull();
    const badan = (lain: object) => JSON.stringify({ playerId: X, secret: "a".repeat(32), solo: solo(), ...lain });
    expect(bacaSelaras(badan({ simpanan: simpanan({ nota: "x".repeat(50_000) }), asas: 0 }))?.awan?.asas).toBe(0);
    expect(bacaSelaras(badan({ simpanan: { version: 1 }, asas: 0 }))).toBeNull();
    expect(bacaSelaras(badan({ sampah: "x".repeat(3_000) }))).toBeNull();
  });
});
