/**
 * Pelan 054a — pejalan kaki. Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting fail ini.
 *
 * API yang dituntut:
 * - `src/world/pedestrians.ts` (data tulen; tiada React/three):
 *   `type Pedestrian = { id: string; x: number; z: number; heading: number; speed: number; fade: number; look: number;
 *     state: "jalan" | "menunggu" | "melintas" | "berdiri" | "mengelak" }`
 *     heading: hadapan = (sin h, cos h). speed: m/s sebenar. fade: 0 (hilang) hingga 1. look: indeks rupa.
 *   `MAX_PEDESTRIANS = 24`, `LOOK_COUNT >= 6`
 *   `pedestrianCount(minutes, raining): number`
 *   `createPedestrians(count, around, rng): Pedestrian[]`
 *   `stepPedestrians(list, dt, ctx): Pedestrian[]` — senarai baharu; input tidak diubah. ctx:
 *     `{ player: { x, z, vx, vz, onFoot }, parked?: { x, z, r }[], cars: readonly NPCTrafficVehicle[],
 *        avoid?: { x, z, r } | null, count?: number, rng }`
 * - `updateNPCTraffic(..., { pedestrians })`: kereta berhenti untuk pejalan kaki di atas jalan di hadapannya.
 * - `src/components/3d/pedestrian-bake.ts`:
 *   `bakePedestrian(scene, animations): { vertexCount; positions: Float32Array; clips: Record<"idle" | "walk", { start; frames; duration }> }`
 *   positions = xyz setiap bucu, bingkai demi bingkai, dalam meter; kaki di y = 0, hadapan = +z, tongkat lengan dibuang.
 */
import { CHARACTER_SETS } from "@/components/3d/character-style";
import { bakePedestrian } from "@/components/3d/pedestrian-bake";
import { ROAD_LINES, WORLD_RING } from "@/components/3d/road-tiles";
import { worldColliders } from "@/components/3d/world-collision";
import { type NPCTrafficVehicle, generateNPCTraffic, updateNPCTraffic } from "@/lib/npc-traffic";
import {
  LOOK_COUNT,
  MAX_PEDESTRIANS,
  type Pedestrian,
  createPedestrians,
  pedestrianCount,
  stepPedestrians,
} from "@/world/pedestrians";
import type * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";

const LINES = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];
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

/** Jarak ke garis tengah jalan terdekat. Turapan ≤ 4.8 m, kaki lima 4.8–6 m; memintas orang boleh memijak 35 cm tepi jalan. */
const toLine = (v: number) => Math.min(...LINES.map((line) => Math.abs(v - line)));
const onRoad = (p: { x: number; z: number }) => toLine(p.x) < 4.45 || toLine(p.z) < 4.45;
/** Lintasan berada di muka simpang: satu paksi di atas turapan, satu lagi di jalur kaki lima. */
const atCrossing = (p: { x: number; z: number }) => {
  const [near, far] = [toLine(p.x), toLine(p.z)].sort((a, b) => a - b);
  return near < 4.85 && far >= 4.45 && far <= 6.05;
};
const inCity = (p: { x: number; z: number }) => Math.abs(p.x) <= WORLD_RING && Math.abs(p.z) <= WORLD_RING;
const far = { x: 0, z: 0, vx: 0, vz: 0, onFoot: true };
const rects = worldColliders();
const inside = (p: { x: number; z: number }) =>
  rects.some((r) => p.x > r.minX - 0.2 && p.x < r.maxX + 0.2 && p.z > r.minZ - 0.2 && p.z < r.maxZ + 0.2);

type Ctx = Parameters<typeof stepPedestrians>[2];

function simulate(
  seconds: number,
  seed: number,
  ctx: (t: number, list: Pedestrian[]) => Partial<Ctx>,
  each: (now: Pedestrian[], before: Pedestrian[], cars: NPCTrafficVehicle[], t: number) => void,
  carCount = 8,
  start = { x: 0, z: 0 },
) {
  const rng = seeded(seed);
  let cars = generateNPCTraffic(carCount, rng);
  let list = createPedestrians(MAX_PEDESTRIANS, start, rng);
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT;
    const before = list;
    cars = updateNPCTraffic(cars, DT, { pedestrians: list });
    list = stepPedestrians(list, DT, { player: far, cars, rng, ...ctx(t, list) });
    each(list, before, cars, t);
  }
  return { list, cars };
}

describe("054a bilangan mengikut masa dan hujan", () => {
  it("siang ramai, malam sunyi, hujan berkurang", () => {
    expect(MAX_PEDESTRIANS).toBe(24);
    expect(LOOK_COUNT).toBeGreaterThanOrEqual(6);
    expect(pedestrianCount(8 * 60, false)).toBeGreaterThanOrEqual(20);
    expect(pedestrianCount(17 * 60, false)).toBe(MAX_PEDESTRIANS);
    expect(pedestrianCount(2 * 60, false)).toBeLessThanOrEqual(4);
    expect(pedestrianCount(23 * 60, false)).toBeLessThanOrEqual(8);
    for (let m = 0; m < 1440; m += 10) {
      const dry = pedestrianCount(m, false);
      expect(Number.isInteger(dry) && dry >= 0 && dry <= MAX_PEDESTRIANS).toBe(true);
      expect(pedestrianCount(m, true)).toBeLessThanOrEqual(Math.ceil(dry / 2));
    }
  });

  it("perubahan bilangan berlaku dengan pudar, bukan lesap serta-merta", () => {
    const { list } = simulate(
      12,
      5,
      (t) => ({ count: t < 2 ? 24 : 6 }),
      (now, before) => {
        const ids = new Set(now.filter((p) => p.fade > 0).map((p) => p.id));
        for (const p of before)
          if (p.fade > 0.35) expect(ids.has(p.id), `${p.id} lesap pada fade ${p.fade}`).toBe(true);
      },
    );
    expect(list.filter((p) => p.fade > 0)).toHaveLength(6);
  });
});

describe("054a permulaan", () => {
  it("bermula di kaki lima sekitar pemain, pelbagai rupa dan arah, tidak bertindih", () => {
    const list = createPedestrians(MAX_PEDESTRIANS, { x: 10, z: -25 }, seeded(3));
    expect(list).toHaveLength(MAX_PEDESTRIANS);
    expect(new Set(list.map((p) => p.id)).size).toBe(MAX_PEDESTRIANS);
    expect(new Set(list.map((p) => p.look)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(list.map((p) => Math.round(p.heading * 2))).size).toBeGreaterThanOrEqual(3);
    for (const [i, p] of list.entries()) {
      expect(onRoad(p), `${p.id} di atas jalan`).toBe(false);
      expect(inside(p)).toBe(false);
      expect(Math.hypot(p.x - 10, p.z + 25)).toBeLessThanOrEqual(80);
      expect(p.look).toBeLessThan(LOOK_COUNT);
      for (const q of list.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(0.6);
    }
  });
});

describe("054a rng tetap", () => {
  it.each([0, 0.1, 0.5, 0.62, 0.95, 0.999999])(
    "rng sentiasa %d: permulaan dan kemunculan semula tidak bergelung tanpa had",
    (value) => {
      let calls = 0;
      const rng = () => {
        if (++calls > 500_000) throw new Error("gelung tanpa had");
        return value;
      };
      let list = createPedestrians(MAX_PEDESTRIANS, { x: 20, z: 31 }, rng);
      expect(list).toHaveLength(MAX_PEDESTRIANS);
      for (let i = 0; i < 60; i++)
        list = stepPedestrians(list, DT, { player: { x: -100, z: 100, vx: 0, vz: 0, onFoot: true }, cars: [], rng });
      expect(list.filter((p) => p.fade === 1).length).toBeGreaterThanOrEqual(20);
    },
  );
});

describe("054a berjalan di bandar selama 10 minit", () => {
  it.each([11, 12, 13])(
    "benih %i: kekal di laluan, tiada lompatan, tembus, perlanggaran atau tersekat",
    (seed) => {
      const faults = new Map<string, string>();
      const fault = (kind: string, detail: string) => {
        if (!faults.has(kind)) faults.set(kind, detail);
      };
      const crossed = new Set<string>();
      const travelled = new Map<string, number>();
      const still = new Map<string, number>();
      let standing = 0;
      let overlaps = 0;
      let samples = 0;
      let carTravel = 0;
      let frame = 0;
      let lastCars: NPCTrafficVehicle[] | null = null;
      simulate(
        600,
        seed,
        () => ({}),
        (now, before, cars, t) => {
          frame++;
          const old = new Map(before.map((p) => [p.id, p]));
          for (const p of now) {
            if (p.fade === 0) continue;
            const where = `${p.id} ${p.state} (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) t=${t.toFixed(1)}`;
            if (!inCity(p)) fault("di luar bandar", where);
            if (inside(p)) fault("dalam halangan", where);
            if (onRoad(p) && !atCrossing(p)) fault("di jalan, bukan lintasan", where);
            if (p.state === "melintas") crossed.add(p.id);
            if (p.state === "berdiri") standing++;
            const q = old.get(p.id);
            if (!q || q.fade === 0) continue;
            const moved = Math.hypot(p.x - q.x, p.z - q.z);
            if (moved > 2.2 * DT) fault("melompat", `${where} ${moved.toFixed(2)} m`);
            travelled.set(p.id, (travelled.get(p.id) ?? 0) + moved);
            still.set(p.id, moved < 0.002 ? (still.get(p.id) ?? 0) + DT : 0);
            if ((still.get(p.id) ?? 0) >= 40) fault("tersekat 40 s", where);
            if (moved > 0.02 && p.state === "jalan") {
              // Semasa membelok di bucu, pergerakan boleh mengikut arah bingkai sebelumnya.
              const along = (h: number) => ((p.x - q.x) * Math.sin(h) + (p.z - q.z) * Math.cos(h)) / moved;
              if (Math.max(along(p.heading), along(q.heading)) < 0.2)
                fault("berjalan mengiring atau ke belakang", where);
            }
          }
          if (frame % 15 === 0)
            for (const [i, p] of now.entries())
              for (const q of now.slice(i + 1)) {
                if (p.fade < 1 || q.fade < 1) continue;
                samples++;
                if (Math.hypot(p.x - q.x, p.z - q.z) < 0.4) overlaps++;
              }
          for (const [i, car] of cars.entries()) {
            const from = lastCars?.[i];
            if (from) carTravel += Math.hypot(car.position.x - from.position.x, car.position.z - from.position.z);
            const [hx, hz] = car.roadAxis === "z" ? [0.95, 2.4] : [2.4, 0.95];
            for (const p of now)
              if (
                p.fade > 0 &&
                Math.abs(p.x - car.position.x) < hx + 0.15 &&
                Math.abs(p.z - car.position.z) < hz + 0.15
              )
                fault(
                  "dilanggar kereta",
                  `${car.id} (${car.position.x.toFixed(1)}, ${car.position.z.toFixed(1)}) ${car.direction} ${car.speed.toFixed(1)} m/s × ${p.id} ${p.state} (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) t=${t.toFixed(1)}`,
                );
          }
          lastCars = cars;
        },
      );
      expect(Object.fromEntries(faults)).toEqual({});
      expect(crossed.size, "ramai yang melintas jalan").toBeGreaterThanOrEqual(12);
      expect(standing, "ada yang berhenti seketika").toBeGreaterThan(100);
      expect([...travelled.values()].filter((d) => d > 250).length).toBeGreaterThanOrEqual(20);
      expect(overlaps / samples, "bertindih sesama sendiri").toBeLessThan(0.0005);
      expect(carTravel / 8 / 600, "trafik masih mengalir (m/s)").toBeGreaterThan(1.5);
    },
    30_000,
  );
});

describe("054a kereta memberi laluan", () => {
  const car = (z: number, speed: number): NPCTrafficVehicle => ({
    id: "k",
    position: { x: 3, z },
    heading: 0,
    speed,
    color: "#fff",
    roadAxis: "z",
    roadValue: 0,
    direction: 1,
  });
  const run = (pedestrians?: { x: number; z: number }[]) => {
    let cars = [car(6, 6)];
    for (let i = 0; i < 90; i++) cars = updateNPCTraffic(cars, DT, pedestrians ? { pedestrians } : undefined);
    return cars[0].position.z;
  };
  it("berhenti untuk orang di atas jalan, tidak untuk orang di kaki lima", () => {
    expect(run([{ x: -2, z: 20 }])).toBeLessThanOrEqual(20 - 2.4 - 0.8);
    expect(run([{ x: 5.2, z: 20 }])).toBe(run());
    expect(run([{ x: 0, z: 2 }])).toBe(run());
  });
});

describe("054a pemain", { timeout: 120_000 }, () => {
  it("pemain berdiri di kaki lima: mereka berjalan mengelilinginya, tidak menembusi dan tidak beratur selamanya", () => {
    const player = { x: 20, z: 5.2, vx: 0, vz: 0, onFoot: true };
    const west = new Set<string>();
    const passed = new Set<string>();
    simulate(
      600,
      21,
      () => ({ player }),
      (now) => {
        for (const p of now) {
          if (p.fade === 0) continue;
          const d = Math.hypot(p.x - player.x, p.z - player.z);
          expect(d, `${p.id} menembusi pemain`).toBeGreaterThanOrEqual(0.55);
          if (Math.abs(p.z - player.z) < 2.5 && Math.abs(p.x - player.x) < 8) {
            if (p.x < 17) west.add(p.id);
            if (p.x > 23 && west.has(p.id)) passed.add(p.id);
            if (p.x > 23) west.add(`t${p.id}`);
            if (p.x < 17 && west.has(`t${p.id}`)) passed.add(p.id);
          }
          if (onRoad(p) && !atCrossing(p)) expect(d, `${p.id} di jalan tanpa sebab`).toBeLessThan(8);
        }
      },
      0,
      player,
    );
    expect(passed.size, "ada yang melepasi pemain").toBeGreaterThanOrEqual(2);
  });

  it("motor di atas kaki lima: mereka mengelak sebelum dilanggar", () => {
    let dodged = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let close = Number.POSITIVE_INFINITY;
      simulate(
        14,
        seed,
        (t) => ({ player: { x: -70 + 10 * t, z: 5.2, vx: 10, vz: 0, onFoot: false } }),
        (now, _before, _cars, t) => {
          const x = -70 + 10 * t;
          for (const p of now) {
            if (p.fade === 0) continue;
            if (p.state === "mengelak") dodged++;
            // Badan motor: 1.8 m panjang, 0.7 m lebar.
            if (t > 1 && Math.abs(p.x - x) < 0.9) close = Math.min(close, Math.abs(p.z - 5.2));
          }
        },
        0,
      );
      expect(close, `benih ${seed}`).toBeGreaterThanOrEqual(0.65);
    }
    expect(dodged).toBeGreaterThan(30);
  });

  it("kenderaan diparkir di kaki lima dielak", () => {
    const parked = [{ x: 20, z: 5.2, r: 1 }];
    simulate(
      300,
      8,
      () => ({ parked, player: { ...far, x: 20, z: 12 } }),
      (now) => {
        for (const p of now)
          if (p.fade > 0) expect(Math.hypot(p.x - 20, p.z - 5.2), `${p.id} menembusi motor`).toBeGreaterThanOrEqual(1);
      },
      0,
    );
  });

  it("mengikut pemain ke kawasan lain; muncul semula jauh dari pemain", () => {
    const there = { x: 100, z: -100, vx: 0, vz: 0, onFoot: true };
    const { list } = simulate(
      8,
      4,
      (t) => ({ player: t < 2 ? far : there }),
      (now, before, _cars, t) => {
        if (t < 2.1) return;
        const old = new Map(before.map((p) => [p.id, p]));
        for (const p of now) {
          const q = old.get(p.id);
          if (!q || p.fade === 0 || Math.hypot(p.x - q.x, p.z - q.z) < 1) continue;
          expect(Math.hypot(p.x - there.x, p.z - there.z), "muncul di depan mata").toBeGreaterThanOrEqual(30);
        }
      },
    );
    expect(list.filter((p) => p.fade > 0 && Math.hypot(p.x - 100, p.z + 100) <= 80).length).toBeGreaterThanOrEqual(20);
  });

  it("kawasan serah terima dikosongkan", () => {
    const avoid = { x: 60, z: 34.8, r: 7 };
    simulate(
      60,
      9,
      (t) => ({ avoid: t > 20 ? avoid : null, player: { ...far, x: 60, z: 31 } }),
      (now, _b, _c, t) => {
        if (t < 21.5) return;
        for (const p of now)
          if (p.fade > 0) expect(Math.hypot(p.x - avoid.x, p.z - avoid.z)).toBeGreaterThanOrEqual(avoid.r - 0.1);
      },
    );
  });

  it("input tidak diubah, dan dt besar tidak menyebabkan lompatan", () => {
    const rng = seeded(2);
    const list = createPedestrians(MAX_PEDESTRIANS, far, rng);
    const copy = structuredClone(list);
    const next = stepPedestrians(list, 3, { player: far, cars: [], rng });
    expect(list).toEqual(copy);
    for (const p of next) {
      const q = list.find(({ id }) => id === p.id);
      if (q && p.fade === 1) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThanOrEqual(0.5);
    }
  });
});

const NODE_FS = "node:fs";
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync(path: string): Uint8Array };

async function load(url: string) {
  const file = Uint8Array.from(readFileSync(`public${url}`));
  const view = new DataView(file.buffer);
  const size = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + size)));
  for (const key of ["images", "textures", "samplers", "materials"]) delete json[key];
  json.extensionsUsed = [];
  json.extensionsRequired = [];
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) primitive.material = undefined;
  const raw = new TextEncoder().encode(JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(raw.length / 4) * 4).fill(32);
  padded.set(raw);
  const rest = file.subarray(20 + size);
  const out = new Uint8Array(20 + padded.length + rest.length);
  const head = new DataView(out.buffer);
  head.setUint32(0, 0x46546c67, true);
  head.setUint32(4, 2, true);
  head.setUint32(8, out.length, true);
  head.setUint32(12, padded.length, true);
  head.setUint32(16, 0x4e4f534a, true);
  out.set(padded, 20);
  out.set(rest, 20 + padded.length);
  return new Promise<{ scene: T.Group; animations: T.AnimationClip[] }>((resolve, reject) =>
    new GLTFLoader().parse(out.buffer, "", resolve, reject),
  );
}

describe("054a animasi dibakar", () => {
  const { receiverF, receiverM } = CHARACTER_SETS.mini.urls;
  for (const [name, url] of [
    ["perempuan", receiverF],
    ["lelaki", receiverM],
  ]) {
    it(`${name}: tinggi betul, kaki di tanah, kaki melangkah, gelung lancar, tiada tongkat`, async () => {
      const { scene, animations } = await load(url);
      const { positions, vertexCount, clips } = bakePedestrian(scene, animations);
      expect(positions.length).toBe(vertexCount * 3 * (clips.idle.frames + clips.walk.frames));
      expect(vertexCount).toBeLessThanOrEqual(3000);
      const at = (frame: number, v: number, axis: number) => positions[(frame * vertexCount + v) * 3 + axis];
      for (const clip of [clips.idle, clips.walk]) {
        expect(clip.duration).toBeGreaterThan(0.2);
        for (let f = clip.start; f < clip.start + clip.frames; f++) {
          let [low, high, reach] = [9, -9, 0];
          for (let v = 0; v < vertexCount; v++) {
            low = Math.min(low, at(f, v, 1));
            high = Math.max(high, at(f, v, 1));
            reach = Math.max(reach, Math.abs(at(f, v, 0)));
          }
          expect(Math.abs(low), `bingkai ${f}: tapak kaki`).toBeLessThanOrEqual(0.09);
          expect(high).toBeGreaterThanOrEqual(1.3);
          expect(high).toBeLessThanOrEqual(1.65);
          expect(reach, "tongkat lengan dibuang (dengan tongkat: 1.03)").toBeLessThanOrEqual(0.82);
        }
      }
      const { start, frames } = clips.walk;
      expect(frames).toBeGreaterThanOrEqual(8);
      let swing = 0;
      let seam = 0;
      let step = 0;
      for (let v = 0; v < vertexCount; v++) {
        const z = Array.from({ length: frames }, (_, f) => at(start + f, v, 2));
        swing = Math.max(swing, Math.max(...z) - Math.min(...z));
        seam = Math.max(seam, Math.abs(z[0] - z[frames - 1]));
        for (let f = 1; f < frames; f++) step = Math.max(step, Math.abs(z[f] - z[f - 1]));
      }
      expect(swing, "ayunan kaki (m)").toBeGreaterThanOrEqual(0.25);
      expect(seam, "gelung tidak tersentak").toBeLessThanOrEqual(step * 1.6);
    });
  }
});
