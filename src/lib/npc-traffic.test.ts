import { describe, expect, it } from "vitest";
import {
  type NPCTrafficVehicle,
  clearLiveTraffic,
  drainTrafficMoves,
  generateNPCTraffic,
  lapangkanSekitar,
  setLiveTraffic,
  updateNPCTraffic,
} from "./npc-traffic";

// ── NPC Traffic ──────────────────────────────────────────────────

describe("generateNPCTraffic", () => {
  it("jana bilangan yang diminta", () => {
    const v = generateNPCTraffic(8, () => 0.5);
    expect(v).toHaveLength(8);
  });

  it("jana 0", () => {
    const v = generateNPCTraffic(0, () => 0.5);
    expect(v).toHaveLength(0);
  });

  it("id unik setiap kenderaan", () => {
    const v = generateNPCTraffic(5, () => 0.5);
    const ids = v.map((n) => n.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(5);
  });

  it("roadAxis atau x atau z", () => {
    const v = generateNPCTraffic(10, () => 0.5);
    for (const n of v) {
      expect(n.roadAxis).oneOf(["x", "z"]);
    }
  });

  it("heading betul mengikut paksi", () => {
    const v = generateNPCTraffic(20, () => 0.5);
    for (const n of v) {
      if (n.roadAxis === "z") {
        expect(n.heading).oneOf([0, Math.PI]);
      } else {
        expect(n.heading).oneOf([Math.PI / 2, -Math.PI / 2]);
      }
    }
  });
});

describe("updateNPCTraffic", () => {
  it("balut sempadan +200 / -200 paksi-z", () => {
    const v = generateNPCTraffic(1, () => 0.5);
    const result = updateNPCTraffic(v, 50);
    expect(result[0].position.z).toBeGreaterThanOrEqual(-200);
    expect(result[0].position.z).toBeLessThanOrEqual(200);
  });

  it("balut sempadan +200 / -200 paksi-x", () => {
    const v = generateNPCTraffic(1, () => 0.26);
    const result = updateNPCTraffic(v, 50);
    expect(result[0].position.x).toBeGreaterThanOrEqual(-200);
    expect(result[0].position.x).toBeLessThanOrEqual(200);
  });

  it("tidak ubah property lain", () => {
    const v = generateNPCTraffic(1, () => 0.5);
    const original = v[0];
    const result = updateNPCTraffic(v, 0.016);
    expect(result[0].speed).toBe(original.speed);
    expect(result[0].color).toBe(original.color);
    expect(result[0].roadAxis).toBe(original.roadAxis);
    expect(result[0].roadValue).toBe(original.roadValue);
  });

  it("delta 0 tidak ubah posisi", () => {
    const v = generateNPCTraffic(3, () => 0.5);
    const positions = v.map((n) => ({ ...n.position }));
    const result = updateNPCTraffic(v, 0);
    for (let i = 0; i < result.length; i++) {
      expect(result[i].position.x).toBe(positions[i].x);
      expect(result[i].position.z).toBe(positions[i].z);
    }
  });
});

// ── Pelan 041b A: pemain berdiri di tengah lorong ────────────────

/** Kereta di jalan utara-selatan x = 20, lorong kanan (+3), menuju +z, jauh dari simpang 0/40. */
function laneCar(z: number, speed = 6): NPCTrafficVehicle {
  return {
    id: "npc-lane",
    position: { x: 23, z },
    heading: 0,
    speed,
    color: "#fff",
    roadAxis: "z",
    roadValue: 20,
    direction: 1,
  };
}

describe("pemain berdiri di tengah lorong (Pelan 041b A)", () => {
  const DT = 1 / 60;

  it("10 s: kereta tidak menembusi pemain, tidak mengundur, lalu bergerak semula selepas pemain beredar", () => {
    const player = { x: 23, z: 22 };
    let cars = [laneCar(10)];
    let minGap = Number.POSITIVE_INFINITY;
    let reversed = 0;
    for (let t = 0; t < 10; t += DT) {
      const before = cars[0].position.z;
      cars = updateNPCTraffic(cars, DT, { player });
      if (cars[0].position.z < before - 1e-9) reversed++;
      minGap = Math.min(minGap, player.z - cars[0].position.z);
    }
    expect(reversed).toBe(0);
    expect(minGap).toBeGreaterThanOrEqual(0);
    expect(cars[0].speed).toBe(0);

    const after = updateNPCTraffic(cars, 2, undefined);
    expect(after[0].position.z).toBeGreaterThan(cars[0].position.z + 1);
  });

  it("kereta sudah terlalu rapat dengan pemain (jarak < FOLLOW_GAP): berhenti di tempat, tidak mengundur", () => {
    // Jarak 5 m < FOLLOW_GAP: kereta sudah berhenti pada langkah pertama dan
    // kekal di situ — ia tidak mengundur walaupun pemain masih berdiri di hadapan.
    const player = { x: 23, z: 20 };
    let cars = [laneCar(20 - 5)];
    const start = cars[0].position.z;
    let minGap = Number.POSITIVE_INFINITY;
    for (let t = 0; t < 3; t += DT) {
      cars = updateNPCTraffic(cars, DT, { player });
      minGap = Math.min(minGap, player.z - cars[0].position.z);
    }
    expect(cars[0].position.z).toBe(start);
    expect(minGap).toBeGreaterThanOrEqual(5 - 1e-9);
    expect(cars[0].speed).toBe(0);
  });

  it("kereta yang sudah melepasi garis berhenti tidak dipaparkan semula ke garis", () => {
    // z = 33.5: dalam langkah pertama ia bergerak 0.15 m (melepasi garis 32) dan
    // berhenti di situ; langkah berikutnya tidak boleh menolak ia kembali ke 32.
    const cars = updateNPCTraffic([laneCar(33.35)], DT);
    expect(cars[0].position.z).toBeGreaterThanOrEqual(33.35);
    const next = updateNPCTraffic(cars, DT);
    expect(next[0].position.z).toBeGreaterThanOrEqual(cars[0].position.z);
  });
});

describe("kereta parkir (Pelan 041c)", () => {
  it("kereta dalam set parked tidak bergerak dan lajunya kekal", () => {
    const cars = [laneCar(-20)];
    const after = updateNPCTraffic(cars, 1, { parked: new Set(["npc-lane"]) });
    expect(after[0].position.z).toBe(-20);
    expect(after[0].speed).toBe(cars[0].speed);
  });

  it("kereta parkir bukan halangan: kereta lain di lorong sama terus memacu", () => {
    // Dua kereta lorong sama; kereta belakang diparkir. Kereta hadapan (di
    // belakang secara arah? tidak — kereta hadapan berada di +z) bebas bergerak.
    const front = { ...laneCar(0), id: "npc-hadapan" };
    const back = { ...laneCar(-30), id: "npc-belakang" };
    const after = updateNPCTraffic([front, back], 1, { parked: new Set(["npc-belakang"]) });
    const f = after.find((v) => v.id === "npc-hadapan")!;
    const b = after.find((v) => v.id === "npc-belakang")!;
    expect(b.position.z).toBe(-30);
    expect(f.position.z).toBeGreaterThan(0);
  });

  it("kereta parkir di lorong pemain tidak memperlahankan kereta lain (tiada FOLLOW_GAP)", () => {
    // Kereta parkir berada 5 m di belakang kereta pemandu pada paksi-z;
    // tanpa pengecualian, kereta pemandu akan mengira jarak negatif.
    const parked = { ...laneCar(-5), id: "npc-parkir" };
    const driver = { ...laneCar(0), id: "npc-pandu" };
    const after = updateNPCTraffic([driver, parked], 0.5, { parked: new Set(["npc-parkir"]) });
    const d = after.find((v) => v.id === "npc-pandu")!;
    expect(d.position.z).toBeGreaterThan(0);
  });
});

describe("lapangkanSekitar", () => {
  it("permulaan permainan: tiada kereta dalam 30 m, dan tiada dua kereta bertindih", () => {
    const kurier = { x: 19, z: 10 };
    let dipindah = 0;
    for (let k = 0; k < 400; k++) {
      const senarai = generateNPCTraffic(8);
      setLiveTraffic(senarai);
      lapangkanSekitar(kurier);
      const pindah = new Map(drainTrafficMoves().map((m) => [m.id, m]));
      dipindah += pindah.size;
      const akhir = senarai.map((v) => ({ ...v, ...pindah.get(v.id) }));
      for (const [i, v] of akhir.entries()) {
        expect(Math.hypot(v.position.x - kurier.x, v.position.z - kurier.z)).toBeGreaterThan(29.9);
        expect(Math.max(Math.abs(v.position.x), Math.abs(v.position.z))).toBeLessThanOrEqual(163);
        if (!pindah.has(v.id)) continue;
        for (const [j, o] of akhir.entries())
          if (i !== j && o.roadAxis === v.roadAxis && o.roadValue === v.roadValue && o.direction === v.direction)
            expect(Math.hypot(o.position.x - v.position.x, o.position.z - v.position.z)).toBeGreaterThan(6);
      }
    }
    clearLiveTraffic();
    expect(dipindah).toBeGreaterThan(20);
  });
});
