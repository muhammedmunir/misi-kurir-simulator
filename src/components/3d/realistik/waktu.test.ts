import { describe, expect, it } from "vitest";
import { arahCahaya, basahPada, mendungPada, suasanaPada } from "./waktu";

const SEHARI = Array.from({ length: 1441 }, (_, m) => m);

describe("jadual cahaya", () => {
  it("berubah beransur-ansur sepanjang hari termasuk tengah malam", () => {
    for (const m of SEHARI) {
      const [a, b] = [suasanaPada(m, mendungPada("auto", m)), suasanaPada(m + 1, mendungPada("auto", m + 1))];
      expect(Math.abs(a.kuat - b.kuat), `matahari ${m}`).toBeLessThan(0.7);
      expect(Math.abs(a.dedah - b.dedah), `dedahan ${m}`).toBeLessThan(0.08);
      a.kabus.forEach((k, i) => expect(Math.abs(k - b.kabus[i]), `kabus ${m}`).toBeLessThan(0.04));
    }
  });

  it("menukar arah matahari ke bulan hanya semasa cahaya padam", () => {
    for (const m of SEHARI) {
      const [a, b] = [arahCahaya(m), arahCahaya(m + 1)];
      const sama = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      if (sama < 0.999) expect(Math.min(suasanaPada(m, 0).kuat, suasanaPada(m + 1, 0).kuat), `${m}`).toBeLessThan(0.05);
    }
  });

  it("sentiasa menyinar dari atas ufuk", () => {
    for (const m of SEHARI) {
      const [x, y, z] = arahCahaya(m);
      expect(y).toBeGreaterThan(0.04);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
    }
  });

  it("membasahkan jalan semasa hujan dan mengeringkannya perlahan", () => {
    expect(basahPada("auto", 1000)).toBe(1);
    expect(basahPada("auto", 1100)).toBeGreaterThan(0.5);
    expect(basahPada("auto", 780)).toBe(0);
    expect(basahPada("off", 1000)).toBe(0);
    expect(mendungPada("on", 780)).toBe(1);
  });
});
