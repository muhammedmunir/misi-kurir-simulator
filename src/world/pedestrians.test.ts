import { type NPCTrafficVehicle, updateNPCTraffic } from "@/lib/npc-traffic";
import { describe, expect, it } from "vitest";
import {
  type Pedestrian,
  type PedestrianContext,
  createPedestrians,
  pedestrianCount,
  stepPedestrians,
} from "./pedestrians";

const DT = 1 / 30;

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const farPlayer = { x: 0, z: 0, vx: 0, vz: 0, onFoot: true };

function walker(overrides: Partial<Pedestrian> = {}): Pedestrian {
  return {
    id: "ujian",
    x: 0,
    z: 5.2,
    heading: Math.PI / 2,
    speed: 0,
    fade: 1,
    look: 0,
    state: "jalan",
    direction: 0,
    along: 0,
    lane: 5.2,
    side: 0,
    cruise: 1.2,
    goal: 34.8,
    crossing: false,
    restLeft: 0,
    leaving: false,
    nextRest: 1000,
    ...overrides,
  };
}

function ctx(overrides: Partial<PedestrianContext> = {}): PedestrianContext {
  return { player: farPlayer, cars: [], rng: seeded(1), ...overrides };
}

/** Kereta di jalan x = roadValue, bergerak sepanjang paksi roadAxis. */
function car(roadAxis: "x" | "z", roadValue: number, position: number, direction: 1 | -1 = 1): NPCTrafficVehicle {
  const lane = 3 * direction;
  return {
    id: "kereta",
    position: roadAxis === "z" ? { x: roadValue + lane, z: position } : { x: position, z: roadValue - lane },
    heading: 0,
    speed: 0,
    color: "#fff",
    roadAxis,
    roadValue,
    direction,
  };
}

describe("bilangan pejalan kaki mengikut masa dan hujan", () => {
  it("puncak pagi 7–9, malam sunyi, hujan separuh", () => {
    expect(pedestrianCount(13 * 60, false)).toBe(24);
    expect(pedestrianCount(7 * 60, false)).toBe(22);
    expect(pedestrianCount(23 * 60, false)).toBe(6);
    expect(pedestrianCount(13 * 60, true)).toBe(12);
    expect(pedestrianCount(23 * 60, true)).toBe(3);
    expect(pedestrianCount(13 * 60, true)).toBeLessThan(pedestrianCount(13 * 60, false));
  });
});

describe("melintas jalan", () => {
  // Pejalan kaki arah +x di kaki lima z = 5.2 menghampiri bucu x = 40 - 5.2 = 34.8;
  // dari situ ia melintas jalan x = 40 (kereta roadAxis "z", roadValue 40).
  const atCorner = () => walker({ along: 33, x: 33, goal: 34.8, lane: 5.2 });

  it("menunggu di tepi jalan bila kereta berada dalam jarak [-3.6, 14] m", () => {
    const blocking = car("z", 40, 0, 1);
    let list = [atCorner()];
    for (let i = 0; i < 200; i++) {
      list = stepPedestrians(list, DT, ctx({ cars: [blocking], rng: () => 0 }));
      expect(list[0].crossing).toBe(false);
    }
    expect(list[0].state).toBe("menunggu");
    expect(list[0].x).toBeCloseTo(34.8, 4);
  });

  it("melintas bila jalan kosong, menyeberang turapan dan tiba di kaki lima seberang", () => {
    let list = [atCorner()];
    let crossed = false;
    let onAsphalt = false;
    for (let i = 0; i < 900; i++) {
      list = stepPedestrians(list, DT, ctx({ rng: () => 0 }));
      const p = list[0];
      if (p.crossing) {
        crossed = true;
        if (Math.abs(p.x - 40) < 3) onAsphalt = true;
      }
      if (crossed && !p.crossing) break;
    }
    expect(crossed).toBe(true);
    expect(onAsphalt).toBe(true);
    expect(list[0].x).toBeGreaterThanOrEqual(45.2 - 1e-6);
    expect(list[0].z).toBeCloseTo(5.2, 5);
  });

  it("kereta yang jauh (> 14 m) atau sudah melepasi (-3.6 m) tidak menghalang lintasan", () => {
    const attempt = (roadValue: number, carZ: number, direction: 1 | -1) => {
      let list = [atCorner()];
      let saw = false;
      for (let i = 0; i < 120; i++) {
        list = stepPedestrians(list, DT, ctx({ cars: [car("z", roadValue, carZ, direction)], rng: () => 0 }));
        saw ||= list[0].crossing;
      }
      return saw;
    };
    expect(attempt(40, 20, 1)).toBe(true);
    expect(attempt(40, 12, 1)).toBe(true);
    expect(attempt(40, 20, -1)).toBe(true);
    // Kereta di jalan lain (roadValue 0) tidak menghalang.
    expect(attempt(0, 0, 1)).toBe(true);
    // Kereta yang menghampiri dalam jarak [-3.6, 14] menghalang.
    expect(attempt(40, 0, 1)).toBe(false);
    expect(attempt(40, 10, -1)).toBe(false);
  });
});

describe("elak dan halangan", () => {
  it("kenderaan diparkir di kaki lima dielak tanpa menembusi", () => {
    const parked = { x: 20, z: 5.2, r: 1 };
    let list = [walker({ along: 12 })];
    let closest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 300; i++) {
      list = stepPedestrians(list, DT, ctx({ parked: [parked] }));
      closest = Math.min(closest, Math.hypot(list[0].x - parked.x, list[0].z - parked.z));
    }
    expect(closest).toBeGreaterThan(1.2);
    expect(list[0].x).toBeGreaterThan(22);
  });

  it("kawasan elak (zon serah terima) mengosongkan pejalan kaki dengan pudar", () => {
    const avoid = { x: 0, z: 5.2, r: 8 };
    let list = [walker({ along: 0 })];
    let maxFade = 1;
    for (let i = 0; i < 60; i++) {
      list = stepPedestrians(list, DT, ctx({ avoid, count: 0 }));
      maxFade = Math.min(maxFade, list[0].fade);
    }
    expect(maxFade).toBe(0);
  });

  it("pudar 0.4 s; orang yang keluar dan masih diperlukan muncul semula", () => {
    let list = [walker({ fade: 1 })];
    // count 0: tidak diperlukan → keluar dan pudar dalam ~0.4 s.
    for (let i = 0; i < 12; i++) list = stepPedestrians(list, DT, ctx({ count: 0 }));
    expect(list[0].fade).toBe(0);
    // diperlukan semula → tiada lagi tanda keluar, pudar naik.
    for (let i = 0; i < 30; i++) list = stepPedestrians(list, DT, ctx({ count: 1 }));
    expect(list[0].leaving).toBe(false);
    expect(list[0].fade).toBe(1);
  });

  it("jarak > 80 m dari pemain: keluar serta-merta (fade 0)", () => {
    const list = stepPedestrians([walker({ x: 100, z: 5.2, along: 100 })], DT, ctx({ count: 1 }));
    expect(list[0].fade).toBe(0);
  });
});

describe("kenderaan memberi laluan kepada pejalan kaki", () => {
  it("kereta berhenti kira-kira 3.6 m sebelum orang di atas jalan", () => {
    const base: NPCTrafficVehicle = {
      id: "k",
      position: { x: 3, z: 6 },
      heading: 0,
      speed: 6,
      color: "#fff",
      roadAxis: "z",
      roadValue: 0,
      direction: 1,
    };
    let cars = [base];
    for (let i = 0; i < 120; i++) cars = updateNPCTraffic(cars, DT, { pedestrians: [{ x: -2, z: 20 }] });
    expect(cars[0].position.z).toBeLessThanOrEqual(20 - 3.6);
    expect(cars[0].position.z).toBeGreaterThan(20 - 3.6 - 0.5);
    expect(cars[0].speed).toBeCloseTo(0, 5);
  });

  it("pejalan kaki di kaki lima atau pudar tidak menghentikan kereta", () => {
    const run = (pedestrians?: { x: number; z: number; fade?: number }[]) => {
      let cars: NPCTrafficVehicle[] = [
        {
          id: "k",
          position: { x: 3, z: 6 },
          heading: 0,
          speed: 6,
          color: "#fff",
          roadAxis: "z",
          roadValue: 0,
          direction: 1,
        },
      ];
      for (let i = 0; i < 120; i++) cars = updateNPCTraffic(cars, DT, pedestrians ? { pedestrians } : undefined);
      return cars[0].position.z;
    };
    expect(run([{ x: 5.2, z: 20 }])).toBe(run());
    expect(run([{ x: -2, z: 20, fade: 0 }])).toBe(run());
  });
});

describe("cipta dan langkah adalah tulen", () => {
  it("cipta: bilangan tepat, rupa pelbagai dan tiada bertindih", () => {
    const list = createPedestrians(24, { x: 0, z: 0 }, seeded(3));
    expect(list).toHaveLength(24);
    expect(list.every((p) => p.fade === 1)).toBe(true);
    expect(new Set(list.map((p) => p.look)).size).toBe(6);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        expect(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z)).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it("input tidak diubah dan dt besar dihadkan", () => {
    const input = [walker()];
    const snapshot = { ...input[0] };
    const out = stepPedestrians(input, 5, ctx());
    expect(input[0]).toEqual(snapshot);
    expect(out[0]).not.toBe(input[0]);
    expect(Math.hypot(out[0].x - snapshot.x, out[0].z - snapshot.z)).toBeLessThanOrEqual(1.2 * 0.1 + 1e-6);
  });
});

describe("dilanggar kenderaan pemain", () => {
  /** Memecut lurus tanpa brek sepanjang jalan z = 0; pulangkan bilangan orang yang dilanggar. */
  function pandu(kmj: number, z: number): number {
    const v = kmj / 3.6;
    const dt = 1 / 20;
    let langgar = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const rng = seeded(seed);
      let list = createPedestrians(24, { x: -140, z }, rng);
      for (let x = -140; x < 140; x += v * dt) {
        const badan = { length: 1.9, width: 0.6, heading: Math.PI / 2 };
        const next = stepPedestrians(list, dt, { player: { x, z, vx: v, vz: 0, onFoot: false, badan }, cars: [], rng });
        langgar += next.filter((p, i) => p.jatuh && !list[i].jatuh).length;
        list = next;
      }
    }
    return langgar;
  }
  it("di lorong jalan tiada orang turun ke hadapan pemain, walaupun ia tidak membrek", () => {
    expect(pandu(60, 3)).toBe(0);
  });
  it("di kaki lima orang sempat mengelak kenderaan perlahan, tetapi bukan yang memecut", () => {
    expect(pandu(30, 5.2)).toBe(0);
    expect(pandu(60, 5.2)).toBeGreaterThan(2);
  });
  it("orang yang dilanggar jatuh, bangun dan menyambung perjalanan", () => {
    const badan = { length: 1.9, width: 0.6, heading: Math.PI / 2 };
    let [p] = stepPedestrians([walker()], DT, ctx({ player: { x: -1, z: 5.2, vx: 10, vz: 0, onFoot: false, badan } }));
    expect(p.state).toBe("jatuh");
    for (let i = 0; i < 7 / DT; i++) [p] = stepPedestrians([p], DT, ctx());
    expect(p.jatuh).toBeUndefined();
    expect(p.speed).toBeGreaterThan(0.5);
  });
});
