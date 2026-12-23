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

  it("badan yang rosak ditolak dan kenderaan yang tidak wujud dibuang", () => {
    const badan = (s: object) => JSON.stringify({ playerId: A, secret: "a".repeat(32), nama: " Ali ", solo: s });
    expect(bacaSelaras(badan(solo({ kenderaan: ["basikal", "roket"] })))?.solo.kenderaan).toEqual(["basikal"]);
    expect(bacaSelaras(badan(solo()))?.nama).toBe("Ali");
    for (const rosak of [{ wang: -1 }, { wang: 1e12 }, { xp: Number.NaN }, { salasilah: "x" }])
      expect(bacaSelaras(badan({ ...solo(), ...rosak }))).toBeNull();
    expect(bacaSelaras("{")).toBeNull();
  });
});
