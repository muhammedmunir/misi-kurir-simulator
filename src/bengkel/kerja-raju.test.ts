import { WATAK } from "@/malam/watak";
import { afterEach, describe, expect, it } from "vitest";
import { type BadanKenderaan, type Kerja, langkahRaju, mulaKerja, raju, tempatKerja, useKerjaRaju } from "./kerja-raju";

const motor: BadanKenderaan = { x: 60, z: -6, heading: Math.PI / 2, w: 0.28, l: 0.9, h: 1.1, rodaDua: true };
const van: BadanKenderaan = { x: 60, z: -5, heading: 0.4, w: 0.95, l: 2.4, h: 2, rodaDua: false };
const jalan = (masa: number, k: BadanKenderaan | null) => {
  for (let i = 0; i < masa * 60; i++) langkahRaju(1 / 60, k);
};
afterEach(() => {
  raju.ada = false;
  jalan(30, null);
});

describe("kerja Raju", () => {
  it("berdiri di luar badan kenderaan dan menghadapnya bagi setiap kerja", () => {
    for (const k of [motor, van])
      for (const jenis of ["servis", "kapasiti", "pecutan", "bateri"] as Kerja[]) {
        const q = tempatKerja(jenis, k, WATAK.raju);
        const [dx, dz] = [q.x - k.x, q.z - k.z];
        const sisi = Math.abs(dx * Math.cos(k.heading) - dz * Math.sin(k.heading));
        const depan = Math.abs(dx * Math.sin(k.heading) + dz * Math.cos(k.heading));
        expect(sisi > k.w + 0.3 || depan > k.l + 0.3, jenis).toBe(true);
        const keTangan = Math.atan2(q.tangan.x - q.x, q.tangan.z - q.z);
        expect(Math.cos(keTangan - q.arah)).toBeGreaterThan(0.95);
      }
  });

  it("datang, membaiki, kemudian pulang ke tempatnya", () => {
    raju.ada = true;
    jalan(8, motor);
    expect(raju.turun).toBe(0);
    expect(mulaKerja("servis")).toBe(true);
    jalan(2, motor);
    expect(raju.turun).toBe(1);
    expect(useKerjaRaju.getState().siap).toBeGreaterThan(0.2);
    jalan(2.5, motor);
    expect(useKerjaRaju.getState().jenis).toBeNull();
    jalan(12, null);
    expect(raju.x).toBeCloseTo(WATAK.raju.x, 1);
    expect(raju.bertugas).toBe(false);
  });

  it("menutup panel menghentikan kerja, dan kerja baharu menggantikan yang lama", () => {
    raju.ada = true;
    jalan(8, motor);
    mulaKerja("servis");
    jalan(2, motor);
    mulaKerja("kapasiti");
    jalan(9, motor);
    expect(useKerjaRaju.getState().jenis).toBeNull();
    mulaKerja("bateri");
    langkahRaju(1 / 60, null);
    expect(useKerjaRaju.getState().jenis).toBeNull();
  });

  it("tidak menahan panel apabila Raju tiada", () => expect(mulaKerja("servis")).toBe(false));
});
