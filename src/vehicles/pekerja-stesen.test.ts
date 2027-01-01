import { describe, expect, it } from "vitest";
import { type Badan, SYIF_MULA, SYIF_TAMAT, langkahPekerja, pekerjaBaharu } from "./pekerja-stesen";

const DT = 1 / 30;
type P = ReturnType<typeof pekerjaBaharu>;
function jalankan(p: P, saat: number, minit: number, panggil = 0, k: Badan | null = null, setiap?: () => void) {
  for (let t = 0; t < saat; t += DT) {
    langkahPekerja(p, DT, minit, panggil, k);
    setiap?.();
  }
}
/** Pulau pam dan tiang kanopi, setempat kepada stesen. */
const pepejal = (p: P) =>
  [-2.05, 2.05].some((x) => Math.abs(p.x - x) < 0.6 && Math.abs(p.z) < 1.6) ||
  [-3.8, 3.8].some((x) => Math.abs(p.x - x) < 0.5 && Math.abs(p.z) < 0.5);

describe("pekerja stesen minyak", () => {
  it("keluar apabila syif bermula, bekerja, dan balik apabila syif tamat", () => {
    const p = pekerjaBaharu();
    jalankan(p, 5, SYIF_MULA - 1);
    expect(p.babak).toBe("tiada");
    const babak = new Set<string>();
    jalankan(p, 120, 12 * 60, 0, null, () => {
      babak.add(p.babak);
      expect(pepejal(p), `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(false);
    });
    expect([...babak].sort()).toEqual(["jalan", "lap", "rehat"]);
    jalankan(p, 30, SYIF_TAMAT, 0, null, () => expect(pepejal(p)).toBe(false));
    expect(p.babak).toBe("tiada");
    expect(p.z).toBeLessThan(-7);
  });

  it("datang menerima bayaran di kedua-dua pam, kemudian kembali bekerja", () => {
    for (const sisi of [-1, 1]) {
      const p = pekerjaBaharu();
      jalankan(p, 20, 12 * 60);
      jalankan(p, 12, 12 * 60, sisi, null, () => expect(pepejal(p)).toBe(false));
      expect(p.babak).toBe("terima");
      expect(Math.sign(p.x)).toBe(sisi);
      jalankan(p, 10, 12 * 60);
      expect(p.babak).not.toBe("terima");
    }
  });

  it("tidak menembusi kereta di antara dua pam, dan tidak datang jika tiada ruang", () => {
    const kereta: Badan = { x: 0, z: 0, heading: 0, w: 0.9, l: 2.2 };
    const p = pekerjaBaharu();
    jalankan(p, 20, 12 * 60, 0, kereta);
    jalankan(p, 15, 12 * 60, -1, kereta, () => {
      expect(Math.abs(p.x) < 0.88 && Math.abs(p.z) < 2.18, `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(false);
    });
    expect(p.babak).not.toBe("tiada");
    const rapat: Badan = { ...kereta, x: 0.7 };
    const q = pekerjaBaharu();
    jalankan(q, 20, 12 * 60, 0, rapat);
    jalankan(q, 15, 12 * 60, 1, rapat);
    expect(q.tuju.babak).not.toBe("terima");
  });
});
