/**
 * Pelan 041b — kemasan selepas maklum balas pemilik. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * A. Trafik NPC tidak pernah mengundur (pemain atau kereta lain lebih dekat daripada FOLLOW_GAP).
 * B. Perabot jalan tidak berhimpit: tiang elektrik, lampu jalan, lampu isyarat dan papan tanda berjarak.
 */
import { streetProps } from "@/components/3d/city-blocks";
import { streetLamps } from "@/components/3d/road-tiles";
import { FOLLOW_GAP, type NPCTrafficVehicle, updateNPCTraffic } from "@/lib/npc-traffic";
import { describe, expect, it } from "vitest";

function car(id: string, z: number, direction: 1 | -1 = 1, speed = 6): NPCTrafficVehicle {
  return {
    id,
    position: { x: 20 + 3 * direction, z },
    heading: direction === 1 ? 0 : Math.PI,
    speed,
    color: "#fff",
    roadAxis: "z",
    roadValue: 20,
    direction,
  };
}

/** Jalankan `seconds` saat pada 60 fps dan pulangkan semua kedudukan z setiap kereta. */
function run(start: NPCTrafficVehicle[], player: { x: number; z: number } | undefined, seconds = 3) {
  let cars = start;
  const trace = new Map<string, number[]>(start.map((c) => [c.id, [c.position.z]]));
  for (let i = 0; i < seconds * 60; i++) {
    cars = updateNPCTraffic(cars, 1 / 60, player ? { player } : undefined);
    for (const c of cars) trace.get(c.id)?.push(c.position.z);
  }
  return { cars, trace };
}

/** Setiap langkah bergerak ke arah pemanduan atau diam; tidak pernah ke belakang. */
function expectNeverReverses(zs: number[], direction: 1 | -1) {
  for (let i = 1; i < zs.length; i++) expect(direction * (zs[i] - zs[i - 1])).toBeGreaterThanOrEqual(-1e-9);
}

describe("A — trafik NPC tidak mengundur", () => {
  // Kedudukan di tengah blok (bukan dekat garis berhenti simpang 0/±40).
  for (const gap of [0.5, 2, 4, FOLLOW_GAP - 0.5]) {
    for (const direction of [1, -1] as const) {
      it(`pemain ${gap} m di hadapan dalam lorong (arah ${direction}): kereta berhenti, tidak mengundur`, () => {
        const c = car("npc-a", direction * 15, direction);
        const player = { x: c.position.x, z: c.position.z + direction * gap };
        const { cars, trace } = run([c], player);
        expectNeverReverses(trace.get("npc-a") ?? [], direction);
        expect(cars[0].speed).toBeGreaterThanOrEqual(0);
      });
    }
  }

  it("pemain berjalan ke arah kereta (melawan arus) dari 20 m hingga 1 m: kereta tidak pernah mengundur", () => {
    let cars = [car("npc-a", 12)];
    const zs = [cars[0].position.z];
    for (let i = 0; i < 240; i++) {
      const playerZ = Math.max(cars[0].position.z + 1, cars[0].position.z + 20 - i * 0.1);
      cars = updateNPCTraffic(cars, 1 / 60, { player: { x: cars[0].position.x, z: playerZ } });
      zs.push(cars[0].position.z);
    }
    expectNeverReverses(zs, 1);
  });

  it("dua kereta sudah terlalu rapat (jarak < FOLLOW_GAP): kereta belakang menunggu, tidak mengundur", () => {
    const front = car("npc-front", 16, 1, 0);
    const back = car("npc-back", 16 - (FOLLOW_GAP - 3), 1, 6);
    const { trace } = run([front, back], undefined, 2);
    expectNeverReverses(trace.get("npc-back") ?? [], 1);
  });

  it("selepas pemain pergi, kereta jalan semula", () => {
    const c = car("npc-a", 15);
    const blocked = run([c], { x: c.position.x, z: 17 }, 2).cars;
    const freed = run(blocked, undefined, 2).cars;
    expect(freed[0].position.z).toBeGreaterThan(blocked[0].position.z + 1);
  });
});

describe("B — perabot jalan tidak berhimpit", () => {
  const props = streetProps();
  const poles = props.filter((p) => p.model.endsWith("/electricity-pole"));
  const signals = props.filter((p) => p.model.endsWith("/traffic-light"));
  const signs = props.filter((p) => p.model.endsWith("/road-sign-street"));
  const lamps = streetLamps();
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearest = (a: { x: number; z: number }, list: readonly { x: number; z: number }[]) =>
    Math.min(Number.POSITIVE_INFINITY, ...list.map((b) => dist(a, b)));

  it("set masih wujud (kemasan bukan dengan membuang semua)", () => {
    expect(poles.length).toBeGreaterThan(0);
    expect(signals.length).toBeGreaterThan(0);
    expect(lamps.length).toBeGreaterThan(0);
  });

  it("tiang elektrik ≥ 4 m dari lampu jalan, lampu isyarat dan papan tanda", () => {
    for (const p of poles) {
      expect(nearest(p, lamps), `tiang (${p.x}, ${p.z}) ke lampu`).toBeGreaterThanOrEqual(4);
      expect(nearest(p, signals), `tiang (${p.x}, ${p.z}) ke lampu isyarat`).toBeGreaterThanOrEqual(4);
      expect(nearest(p, signs), `tiang (${p.x}, ${p.z}) ke papan tanda`).toBeGreaterThanOrEqual(4);
    }
  });

  it("lampu isyarat dan papan tanda ≥ 3 m dari lampu jalan", () => {
    for (const s of [...signals, ...signs]) expect(nearest(s, lamps), `(${s.x}, ${s.z})`).toBeGreaterThanOrEqual(3);
  });

  it("tiada dua tiang elektrik lebih rapat daripada 12 m", () => {
    for (let i = 0; i < poles.length; i++)
      for (let j = i + 1; j < poles.length; j++) expect(dist(poles[i], poles[j])).toBeGreaterThanOrEqual(12);
  });
});
