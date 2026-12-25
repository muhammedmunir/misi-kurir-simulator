import { describe, expect, it } from "vitest";
import { type NPCTrafficVehicle, generateNPCTraffic, updateNPCTraffic } from "./npc-traffic";
import { keretaBerjadual } from "./trafik-bersama";

const P = 4.4;
const L = 1.8;
/** Dua kereta dari jalan bersilang; semasa di simpang kedua-duanya selari dengan paksi jalannya. */
const bertindih = (a: NPCTrafficVehicle, b: NPCTrafficVehicle) =>
  a.roadAxis !== b.roadAxis &&
  a.turn === undefined &&
  b.turn === undefined &&
  Math.abs(a.position.x - b.position.x) < (P + L) / 2 &&
  Math.abs(a.position.z - b.position.z) < (P + L) / 2;

function pertindihan(langkah: (saat: number) => NPCTrafficVehicle[], saat: number, dt: number): number {
  let jumlah = 0;
  for (let t = 0; t < saat; t += dt) {
    const kereta = langkah(t);
    kereta.forEach((a, i) => {
      for (const b of kereta.slice(0, i)) if (bertindih(a, b)) jumlah++;
    });
  }
  return jumlah;
}

describe("kereta di simpang", () => {
  it("kereta memberi laluan kepada jalan bersilang, dan tiada yang tersangkut", () => {
    for (let benih = 1; benih <= 5; benih++) {
      let x = benih * 7919;
      const rng = () => {
        x = (x * 16807) % 2147483647;
        return x / 2147483647;
      };
      let kereta = generateNPCTraffic(8, rng);
      const diam = new Map<string, number>();
      let palingLama = 0;
      const kena = pertindihan(
        (t) => {
          kereta = updateNPCTraffic(kereta, 0.05, { signalTime: t });
          for (const v of kereta) {
            const lama = v.speed < 0.05 ? (diam.get(v.id) ?? 0) + 0.05 : 0;
            diam.set(v.id, lama);
            palingLama = Math.max(palingLama, lama);
          }
          return kereta;
        },
        300,
        0.05,
      );
      expect(kena).toBe(0);
      expect(palingLama).toBeLessThan(25);
    }
  });

  it("jadual bersama tidak menemukan dua kereta di tengah simpang sepanjang satu tempoh", () => {
    expect(pertindihan((t) => Array.from({ length: 8 }, (_, i) => keretaBerjadual(i, t)), 168, 0.1)).toBe(0);
  });
});
