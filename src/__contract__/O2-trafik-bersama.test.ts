import { type NPCTrafficVehicle, redSignal } from "@/lib/npc-traffic";
import { keretaBerjadual, trafikBersama } from "@/lib/trafik-bersama";
import { describe, expect, it } from "vitest";

const N = 8;
const MULA = 1_800_000_000;
const jarak = (a: NPCTrafficVehicle, b: NPCTrafficVehicle) =>
  Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);

describe("O2: trafik yang sama untuk semua pemain", () => {
  it("dua peranti dengan kadar bingkai dan masa masuk berbeza: beza kurang 1 m sepanjang 60 s", () => {
    const a = trafikBersama(N);
    const b = trafikBersama(N);
    let teruk = 0;
    let jarakJalan = 0;
    let dahulu = a(MULA);
    for (let k = 1; k <= 60 * 60; k++) {
      const kini = a(MULA + k / 60);
      jarakJalan += jarak(kini[0], dahulu[0]);
      dahulu = kini;
      if (k < 600 || k % 4) continue;
      const lain = b(MULA + k / 60);
      for (let i = 0; i < N; i++) teruk = Math.max(teruk, jarak(kini[i], lain[i]));
    }
    expect(jarakJalan).toBeGreaterThan(60);
    expect(teruk).toBeLessThan(1);
  });

  it("jadual berulang tanpa lompatan, termasuk pada sambungan pusingan", () => {
    for (let i = 0; i < N; i++) {
      let dahulu = keretaBerjadual(i, MULA);
      let jauh = 0;
      for (let t = 0.1; t < 400; t += 0.1) {
        const kini = keretaBerjadual(i, MULA + t);
        const d = jarak(kini, dahulu);
        expect(d).toBeLessThan(0.75);
        jauh += d;
        dahulu = kini;
      }
      expect(jauh).toBeGreaterThan(400);
    }
  });

  it("kereta tidak melintasi garisan simpang utama semasa lampunya merah", () => {
    for (let i = 0; i < N; i++) {
      for (let t = 0; t < 400; t += 0.1) {
        const a = keretaBerjadual(i, MULA + t);
        if ((a.roadValue === 0) === false && a.speed > 0.05) {
          const s = (k: NPCTrafficVehicle) => (k.roadAxis === "z" ? k.position.z : k.position.x) * k.direction;
          const b = keretaBerjadual(i, MULA + t + 0.1);
          if (b.direction === a.direction && s(a) < -7.99 && s(b) > -7.9)
            expect(redSignal(a.roadAxis, MULA + t)).toBe(false);
        }
      }
    }
  });

  it("kereta berhenti untuk pemain, tidak berundur, kemudian kembali ke jadual", () => {
    // Cari kereta yang sedang bergerak jauh daripada simpang.
    const i = 0;
    let t0 = MULA;
    while (keretaBerjadual(i, t0).speed < 4 || keretaBerjadual(i, t0 + 4).speed < 4) t0 += 0.5;
    const langkah = trafikBersama(N);
    const mula = langkah(t0)[i];
    const z = mula.roadAxis === "z";
    const s = (z ? mula.position.z : mula.position.x) + mula.direction * 14;
    const player = z ? { x: mula.position.x, z: s } : { x: s, z: mula.position.z };
    let dahulu = mula;
    for (let k = 1; k <= 10 * 60; k++) {
      const kini = langkah(t0 + k / 60, { player })[i];
      const maju = kini.direction * (z ? kini.position.z - dahulu.position.z : kini.position.x - dahulu.position.x);
      expect(maju).toBeGreaterThanOrEqual(-1e-6);
      dahulu = kini;
    }
    expect(dahulu.speed).toBeLessThan(0.1);
    expect(jarak(dahulu, { ...dahulu, position: player })).toBeGreaterThan(5.5);
    expect(dahulu.blocked).toBeGreaterThan(2.2);
    let kini = dahulu;
    for (let k = 1; k <= 90 * 60; k++) {
      const baharu = langkah(t0 + 10 + k / 60)[i];
      expect(jarak(baharu, kini)).toBeLessThan(0.35);
      kini = baharu;
    }
    expect(jarak(kini, keretaBerjadual(i, t0 + 100))).toBeLessThan(1);
  });

  it("kereta tidak bertindih pada jalan yang sama", () => {
    for (let t = 0; t < 400; t += 0.5) {
      const semua = Array.from({ length: 20 }, (_, i) => keretaBerjadual(i, MULA + t));
      for (const [i, a] of semua.entries())
        for (const b of semua.slice(i + 1))
          if (
            a.roadAxis === b.roadAxis &&
            a.roadValue === b.roadValue &&
            a.direction === b.direction &&
            !a.turn &&
            !b.turn
          )
            expect(jarak(a, b)).toBeGreaterThan(6);
    }
  });
});
