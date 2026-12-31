import { BoxGeometry, type BufferGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CerminBaharu, kacaModel } from "./cermin";

/** Badan palsu: dua cermin bersegi di kedudukan cermin sedan, dan sebuah kotak badan di tengah. */
const cerminSedan = (sisi: number) => new BoxGeometry(0.08, 0.1, 0.06).translate(sisi * 0.865, 1.01, 0.6);
const sudut = (g: BufferGeometry) => {
  const { position, uv } = g.attributes;
  return Array.from({ length: position.count }, (_, i) => ({
    p: new Vector3().fromBufferAttribute(position, i),
    u: uv.getX(i),
    v: uv.getY(i),
  }));
};

describe("cermin realistik", () => {
  it("kaca mengikut muka cermin model yang menghadap ke belakang, di dalam bingkainya", () => {
    const g = kacaModel(cerminSedan(1), "sedan", 1);
    if (!g) throw new Error("tiada kaca");
    for (const { p } of sudut(g)) {
      expect(p.z).toBeCloseTo(0.5675, 4);
      expect(Math.abs(p.x - 0.865)).toBeLessThan(0.04);
      expect(Math.abs(p.y - 1.01)).toBeLessThan(0.05);
    }
    expect(kacaModel(cerminSedan(1), "sedan", -1)).toBeNull();
  });

  it("belah kiri jalan berada di kiri dalam setiap cermin, dan setiap cermin menunjukkan sisinya sendiri", () => {
    for (const sisi of [1, -1]) {
      const g = kacaModel(cerminSedan(sisi), "sedan", sisi);
      if (!g) throw new Error("tiada kaca");
      const s = sudut(g).sort((a, b) => a.p.x - b.p.x);
      expect((s.at(-1)?.u ?? 0) - s[0].u).toBeCloseTo(0.6);
      expect(sisi > 0 ? s.at(-1)?.u : s[0].u).toBeCloseTo(sisi > 0 ? 1 : 0);
    }
  });

  it.each(["kapcai-110", "kapcai-150", "e-skuter", "sport-250", "e-moto-prestasi", "basikal"])(
    "%s mempunyai dua cermin yang simetri",
    (nama) => {
      const c = new CerminBaharu(nama, {}, -1.2, 1.25);
      const titik = sudut(c.kaca.geometry);
      const kiri = titik.filter(({ p }) => p.x > 0);
      expect(kiri).toHaveLength(titik.length / 2);
      for (const { p } of titik) expect(Math.abs(p.x)).toBeGreaterThan(0.2);
      expect(!!c.badan).toBe(nama === "basikal");
      c.buang();
    },
  );
});
