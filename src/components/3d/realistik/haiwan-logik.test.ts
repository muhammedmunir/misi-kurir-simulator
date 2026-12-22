import { expect, it } from "vitest";
import { rawak } from "./bahan";
import { type JenisHaiwan, SIFAT, buatHaiwan, langkahHaiwan } from "./haiwan-logik";

const bebas = (x: number, z: number) => ({ x, z, hit: false });
const jalankan = (jenis: JenisHaiwan, saat: number, pemain: { x: number; z: number; laju: number }) => {
  const rng = rawak(7);
  const h = buatHaiwan(jenis, { x: 0, z: 0, r: 4 }, rng);
  const jejak = [];
  for (let t = 0; t < saat; t += 1 / 60) {
    langkahHaiwan(h, 1 / 60, { pemain, tolak: bebas, rng });
    jejak.push({ ...h });
  }
  return jejak;
};

it("haiwan yang tidak diganggu kekal di kawasannya dan di tanah", () => {
  for (const jenis of ["kucing", "ayam", "merpati"] as const) {
    const jejak = jalankan(jenis, 90, { x: 60, z: 0, laju: 0 });
    const maks = (f: (h: (typeof jejak)[number]) => number) => jejak.reduce((m, h) => Math.max(m, f(h)), 0);
    expect(maks((h) => Math.hypot(h.x, h.z))).toBeLessThan(5);
    expect(maks((h) => Math.abs(h.y))).toBe(0);
    expect(maks((h) => h.laju)).toBeLessThanOrEqual(SIFAT[jenis].jalan + 0.01);
  }
});

it("ayam dan kucing lari, merpati terbang apabila pemain datang", () => {
  for (const [jenis, tingkah] of [
    ["kucing", "lari"],
    ["ayam", "lari"],
    ["merpati", "terbang"],
  ] as const) {
    const rng = rawak(3);
    const h = buatHaiwan(jenis, { x: 0, z: 0, r: 5 }, rng);
    langkahHaiwan(h, 1 / 60, { pemain: { x: h.x + 0.8, z: h.z, laju: 3 }, tolak: bebas, rng });
    expect(h.tingkah).toBe(tingkah);
  }
});

it("merpati mendarat semula selepas pemain pergi", () => {
  const rng = rawak(11);
  const h = buatHaiwan("merpati", { x: 0, z: 0, r: 4 }, rng);
  let tertinggi = 0;
  for (let t = 0; t < 25; t += 1 / 60) {
    const pemain = t < 0.5 ? { x: h.x + 1, z: h.z, laju: 3 } : { x: 80, z: 80, laju: 0 };
    langkahHaiwan(h, 1 / 60, { pemain, tolak: bebas, rng });
    tertinggi = Math.max(tertinggi, h.y);
  }
  expect(tertinggi).toBeGreaterThan(1.8);
  expect(h.y).toBe(0);
  expect(h.tingkah).not.toBe("terbang");
});
