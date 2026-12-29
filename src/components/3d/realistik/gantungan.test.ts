import { describe, expect, it } from "vitest";
import { Gantungan } from "./gantungan";

const jalankan = (g: Gantungan, saat: number, laju: (t: number) => number, dt = 1 / 60, kemudi = 0) => {
  let [min, maks] = [0, 0];
  for (let t = 0; t < saat; t += dt) {
    g.kemas(dt, laju(t), kemudi);
    min = Math.min(min, g.angguk);
    maks = Math.max(maks, g.angguk);
  }
  return { min, maks };
};

describe("gantungan", () => {
  it("menunduk ketika brek dan mendongak ketika memecut", () => {
    const g = new Gantungan(true);
    expect(jalankan(g, 1, (t) => t * 8).min).toBeLessThan(-0.01);
    jalankan(g, 2, () => 8);
    expect(jalankan(g, 0.8, (t) => 8 - t * 10).maks).toBeGreaterThan(0.015);
  });

  it("kembali rata selepas berhenti", () => {
    const g = new Gantungan(false);
    jalankan(g, 1, (t) => 10 - t * 10);
    jalankan(g, 3, () => 0);
    for (const v of [g.angguk, g.golek, g.naik]) expect(Math.abs(v)).toBeLessThan(0.001);
  });

  it("badan kereta senget ke luar selekoh, motor tidak", () => {
    const kereta = new Gantungan(true);
    jalankan(kereta, 1.5, () => 9, 1 / 60, 1);
    expect(kereta.golek).toBeLessThan(-0.02);
    jalankan(kereta, 1.5, () => 9, 1 / 60, -1);
    expect(kereta.golek).toBeGreaterThan(0.02);
    const motor = new Gantungan(false);
    jalankan(motor, 1.5, () => 9, 1 / 60, 1);
    expect(motor.golek).toBe(0);
  });

  it("kekal terhad pada 10 FPS", () => {
    const g = new Gantungan(true);
    const { min, maks } = jalankan(g, 6, (t) => (Math.floor(t) % 2 ? 0 : 20), 0.1, 1);
    expect(min).toBeGreaterThanOrEqual(-0.06);
    expect(maks).toBeLessThanOrEqual(0.06);
    expect(Math.abs(g.golek)).toBeLessThanOrEqual(0.05);
  });
});
