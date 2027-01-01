import { stepMotor } from "@/vehicles/motor-physics";
import { describe, expect, it } from "vitest";
import { LAJU_BANDAR, LAJU_SELEKOH, bantuPandu } from "./bantu-pandu";
import type { PlayerInput } from "./input";

const DT = 1 / 60;
const PUNCAK = 24;
/** Jalankan motor dari lorong x = 3; `jari` memberi input bagi setiap bingkai. */
function tunggang(
  saat: number,
  jari: (m: { x: number; z: number; heading: number; speed: number }, t: number) => Partial<PlayerInput>,
  mula: { heading?: number; speed?: number; z?: number } = {},
  bantu = true,
) {
  const m = { x: 3, z: 0, heading: 0, speed: 0, steer: 0, lean: 0, ...mula };
  const jejak: { x: number; z: number; heading: number; speed: number }[] = [];
  for (let t = 0; t < saat; t += DT) {
    const asal = { forward: 0, right: 0, sprint: false, brake: false, sentuh: true, ...jari(m, t) };
    const i = bantu ? bantuPandu(asal, m, PUNCAK) : asal;
    Object.assign(
      m,
      stepMotor(m, { throttle: i.forward, steer: i.right, handBrake: i.brake }, DT, false, {
        speedFactor: PUNCAK / 25,
      }),
    );
    m.x += Math.sin(m.heading) * m.speed * DT;
    m.z += Math.cos(m.heading) * m.speed * DT;
    jejak.push({ x: m.x, z: m.z, heading: m.heading, speed: m.speed });
  }
  return { m, jejak };
}
/** Pemain baharu: tolak terus, mula membelok di tepi simpang z = 40, lepaskan apabila hampir lurus. */
const belokDari = (mula: number) => (m: { z: number; heading: number }) => ({
  forward: 1,
  santai: true,
  right: m.z > mula && m.heading < Math.PI / 2 - 0.25 ? -1 : 0,
});

const belokKiri = belokDari(34);

describe("bantuan memandu di telefon", () => {
  it("papan kekunci tidak disentuh", () => {
    const i = { forward: 1, right: 1, sprint: false, brake: false };
    expect(bantuPandu(i, { x: 0, z: 0, heading: 0.1, speed: 20 }, PUNCAK)).toBe(i);
  });

  it("hendal kekal pada laju bandar, pedal minyak sampai laju puncak", () => {
    const santai = tunggang(12, () => ({ forward: 1, santai: true })).m.speed;
    expect(santai).toBeGreaterThan(LAJU_BANDAR - 1.5);
    expect(santai).toBeLessThanOrEqual(LAJU_BANDAR + 0.5);
    expect(tunggang(12, () => ({ forward: 1 })).m.speed).toBeGreaterThan(PUNCAK - 2);
  });

  it("selekoh 90 darjah di simpang kekal di atas jalan; tanpa bantuan ia terbabas", () => {
    const luar = (jejak: { x: number; z: number }[]) =>
      Math.max(...jejak.filter((p) => p.x > 8).map((p) => Math.abs(p.z - 40)));
    const dengan = tunggang(9, belokKiri);
    expect(luar(dengan.jejak)).toBeLessThan(6);
    expect(Math.abs(dengan.m.heading - Math.PI / 2)).toBeLessThan(0.03);
    expect(luar(tunggang(9, belokKiri, {}, false).jejak)).toBeGreaterThan(6);
  });

  it.each([30, 34, 38, 39])("masih selamat apabila mula membelok di z = %s", (mula) => {
    const { jejak } = tunggang(9, belokDari(mula));
    const z = jejak.filter((p) => p.x > 9).map((p) => p.z);
    expect(Math.min(...z)).toBeGreaterThan(33);
    expect(Math.max(...z)).toBeLessThan(47);
  });

  it("motor diperlahankan sendiri semasa stereng dipusing penuh pada laju tinggi", () => {
    const { m } = tunggang(1.5, () => ({ forward: 1, right: 1 }), { speed: PUNCAK });
    expect(m.speed).toBeLessThan(LAJU_SELEKOH + 2);
  });

  it("arah diluruskan di atas jalan, tetapi tidak di luar jalan atau semasa ibu jari membelok", () => {
    const keadaan = { x: 3, z: 15, heading: 0.2, speed: 10 };
    const i = { forward: 1, right: 0, sprint: false, brake: false, sentuh: true };
    expect(bantuPandu(i, keadaan, PUNCAK).right).toBeGreaterThan(0);
    expect(bantuPandu(i, { ...keadaan, x: 20 }, PUNCAK).right).toBe(0);
    expect(bantuPandu({ ...i, right: -0.1 }, keadaan, PUNCAK).right).toBe(-0.1);
    expect(bantuPandu(i, { ...keadaan, heading: 0.7 }, PUNCAK).right).toBe(0);
  });
});
