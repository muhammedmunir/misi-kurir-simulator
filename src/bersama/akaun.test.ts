import { describe, expect, it } from "vitest";
import { type LaporanSolo, bacaSelaras, gabungSolo } from "./akaun";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const solo = (x: Partial<LaporanSolo> = {}): LaporanSolo => ({
  salasilah: A,
  wang: 800,
  xp: 250,
  bersihWang: 800,
  bersihXp: 250,
  serahan: 10,
  hasil: 60,
  kenderaan: ["basikal"],
  ...x,
});
const akaun = { money: 500, xp: 0, vehicles: ["gen-2-matic"] };

describe("satu akaun: gabungan solo dan online", () => {
  it("kali pertama: baki lebih tinggi, semua kenderaan, dan serahan lama tidak masuk papan", () => {
    const { akaun: a, papan } = gabungSolo(akaun, solo(), 0);
    expect(a).toMatchObject({ money: 800, xp: 250, vehicles: ["gen-2-matic", "basikal"] });
    expect(papan).toBeNull();
    expect(gabungSolo({ ...akaun, money: 9_000 }, solo(), 0).akaun.money).toBe(9_000);
  });

  it("selepas itu hanya beza solo ditambah, termasuk perbelanjaan", () => {
    const pertama = gabungSolo(akaun, solo(), 0).akaun;
    const online = { ...pertama, money: pertama.money + 100 };
    const { akaun: a, papan } = gabungSolo(online, solo({ bersihWang: 700, serahan: 12, hasil: 75 }), 60_000);
    expect(a.money).toBe(800);
    expect(papan).toEqual({ serahan: 2, wang: 15 });
  });

  it("laporan yang sama dihantar dua kali tidak dikira dua kali", () => {
    const pertama = gabungSolo(akaun, solo(), 0).akaun;
    const baharu = solo({ bersihWang: 900, bersihXp: 300, serahan: 11, hasil: 68 });
    const sekali = gabungSolo(pertama, baharu, 30_000);
    const dua = gabungSolo(sekali.akaun, baharu, 31_000);
    expect(dua.akaun).toMatchObject({ money: sekali.akaun.money, xp: sekali.akaun.xp });
    expect(dua.papan).toBeNull();
  });

  it("permainan solo baharu tidak memadam akaun", () => {
    const pertama = gabungSolo(akaun, solo({ wang: 5_000, bersihWang: 5_000 }), 0).akaun;
    const { akaun: a } = gabungSolo(pertama, solo({ salasilah: B, wang: 500, bersihWang: 500, xp: 0 }), 1_000);
    expect(a.money).toBe(5_000);
    expect(a.xp).toBe(250);
  });

  it("Ganti dan mula mengosongkan akaun sekali sahaja; laporan berulang tidak memadam kemajuan baharu", () => {
    const lama = gabungSolo(akaun, solo({ wang: 5_000, bersihWang: 5_000 }), 0).akaun;
    const baharu = solo({
      salasilah: B,
      wang: 500,
      bersihWang: 500,
      xp: 0,
      bersihXp: 0,
      serahan: 0,
      hasil: 0,
      ganti: true,
    });
    const { akaun: kosong, papan } = gabungSolo(lama, baharu, 1_000);
    expect(kosong).toMatchObject({ money: 500, xp: 0, vehicles: ["basikal"] });
    expect(papan).toBeNull();
    const online = { ...kosong, money: 700, xp: 90 };
    expect(gabungSolo(online, baharu, 2_000).akaun).toMatchObject({ money: 700, xp: 90 });
    // Peranti lain yang masih memegang permainan lama tidak membawa balik jumlah lama.
    expect(gabungSolo(kosong, solo({ wang: 5_000, bersihWang: 5_000 }), 3_000).akaun).toMatchObject({
      money: 500,
      xp: 0,
    });
    expect(bacaSelaras(JSON.stringify({ playerId: A, secret: "a".repeat(32), solo: baharu }))?.solo.ganti).toBe(true);
  });

  it("dua peranti bergilir pada satu akaun: wang yang dibelanjakan tidak muncul semula", () => {
    const a1 = gabungSolo(akaun, solo({ wang: 1_000, bersihWang: 1_000 }), 0).akaun;
    const b = { salasilah: B, wang: 500, bersihWang: 500, xp: 0, bersihXp: 0 };
    const b1 = gabungSolo(a1, solo(b), 1_000).akaun;
    const b2 = gabungSolo(b1, solo({ ...b, bersihWang: -200 }), 2_000).akaun;
    expect(b2.money).toBe(300);
    const a2 = gabungSolo(b2, solo({ wang: 1_050, bersihWang: 1_050 }), 3_000).akaun;
    expect(a2.money).toBe(350);
  });

  it("kadar dan nilai yang mustahil dipotong sebelum masuk papan", () => {
    const pertama = gabungSolo(akaun, solo(), 0).akaun;
    const { papan } = gabungSolo(pertama, solo({ serahan: 100_000, hasil: 1e9 }), 10_000);
    expect(papan).toEqual({ serahan: 22, wang: 22 * 330 });
  });

  it("kelonggaran papan tidak diisi semula oleh permintaan berulang atau permainan solo baharu", () => {
    let a = gabungSolo(akaun, solo(), 0).akaun;
    let jumlah = 0;
    const lapor = (x: Partial<LaporanSolo>, now: number) => {
      const hasil = gabungSolo(a, solo(x), now);
      a = hasil.akaun;
      jumlah += hasil.papan?.serahan ?? 0;
    };
    for (let i = 1; i <= 10; i++) lapor({ serahan: 10 + 20 * i, hasil: 60 + 6_600 * i }, i);
    expect(jumlah).toBe(20);
    lapor({ salasilah: B, serahan: 0, hasil: 0 }, 20);
    lapor({ salasilah: B, serahan: 20, hasil: 6_600 }, 21);
    expect(jumlah).toBe(20);
    lapor({ salasilah: B, serahan: 23, hasil: 7_000 }, 15_021);
    expect(jumlah).toBe(23);
  });

  it("rekod sebelum had akaun mendapat masa sejak laporan terakhirnya", () => {
    const { kreditPapan: _, ...lama } = gabungSolo(akaun, solo(), 0).akaun;
    expect(gabungSolo(lama, solo({ serahan: 110, hasil: 1_000 }), 500_000).papan?.serahan).toBe(100);
  });

  it("baki dibundarkan kepada sen", () => {
    const a = {
      ...akaun,
      money: 0.1,
      solo: [{ salasilah: A, bersihWang: 0, bersihXp: 0, serahan: 0, hasil: 0, pada: 0 }],
    };
    expect(gabungSolo(a, solo({ bersihWang: 0.2 }), 0).akaun.money).toBe(0.3);
  });

  it("badan yang rosak ditolak dan kenderaan yang tidak wujud dibuang", () => {
    const badan = (s: object) => JSON.stringify({ playerId: A, secret: "a".repeat(32), nama: " Ali ", solo: s });
    expect(bacaSelaras(badan(solo({ kenderaan: ["basikal", "roket"] })))?.solo.kenderaan).toEqual(["basikal"]);
    expect(bacaSelaras(badan(solo()))?.nama).toBe("Ali");
    for (const rosak of [{ wang: -1 }, { wang: 1e12 }, { xp: Number.NaN }, { salasilah: "x" }])
      expect(bacaSelaras(badan({ ...solo(), ...rosak }))).toBeNull();
    expect(bacaSelaras("{")).toBeNull();
  });
});
