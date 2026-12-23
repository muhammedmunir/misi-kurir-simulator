import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { LANE_OFFSET } from "@/lib/npc-traffic";
import { ONLINE_SPAWN, SPAWN_RADIUS } from "@/online/presence";
import { useGameStateStore } from "@/store/gamestate";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { createPedestrians, stepPedestrians } from "@/world/pedestrians";
import { afterEach, expect, it } from "vitest";
import { cameraObstacles, lotCamera, occluders } from "../camera-collision";
import { neighbourhoods } from "../neighbourhood";
import { ROAD_LINES } from "../road-tiles";
import { resolveCircle, worldColliders } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { MOTOR_START } from "./constants";
import { stepFoot } from "./foot";
import { SOLO_START, mulaOnline } from "./new-game-start";
import { stepVehicle } from "./vehicle";
import { getWorldState, restoreWorld } from "./world-state";

const start = getWorldState();
const original = useGameStateStore.getState();
afterEach(() => {
  useGameStateStore.setState(original, true);
  restoreWorld(start);
});

const walls = [
  ["surau", -140, -23],
  ["gerai", -140, 17],
  ["kedai", -100, -143],
  ["pagar", -145, -151.07],
] as const;
for (const [name, x, wall] of walls) {
  it.each([
    ["kaki", 0.35],
    ["basikal", 0.7],
    ["kapcai-110", 0.7],
    ["hatchback-13", 2.2],
  ] as const)(`%s berhenti sebelum ${name}`, (id, offset) => {
    const pos = { x, z: wall - 4 };
    restoreWorld({ pos, onFoot: id === "kaki", motor: { ...pos, heading: 0 } });
    if (id !== "kaki")
      useGameStateStore.setState({
        activeVehicleId: id,
        vehicles: original.vehicles.map((v) => ({ ...v, owned: true })),
      });
    for (let i = 0; i < 120; i++) {
      if (id === "kaki") stepFoot(1, 0, false, 0, false, false, 0.05);
      else stepVehicle({ forward: 1, right: 0, brake: false, sprint: false }, id === "basikal", 0.05);
      expect(getWorldState().pos.z).toBeLessThanOrEqual(wall - offset + 1e-6);
    }
    expect(getWorldState().pos.z).toBeCloseTo(wall - offset, 5);
  });
}
it("orbit kamera bebas dinding surau pada kedua-dua sisi", () => {
  const lots = cameraObstacles("lots");
  for (const sign of [-1, 1]) {
    const eye = { x: -140, y: 1, z: sign === 1 ? -17.8 : -23.35 };
    const desired = { x: eye.x, y: 3, z: eye.z - sign * 8 };
    expect(occluders(eye, desired, lots)).toHaveLength(1);
    const cam = lotCamera(eye, desired, lots);
    expect(occluders(eye, cam, lots)).toEqual([]);
    expect(Math.hypot(cam.x - eye.x, cam.z - eye.z)).toBeCloseTo(8);
  }
});
it("bukaan pagar, padang dan petak kosong boleh dilalui", () => {
  for (const [x, z, kind] of neighbourhoods) {
    for (let dz = -12; dz <= -10; dz += 0.1) expect(resolveCircle({ x, z: z + dz }, 0.35, COLLIDERS).hit).toBe(false);
    if (kind === "padang" || kind === "parkir") expect(resolveCircle({ x, z }, 0.7, COLLIDERS).hit).toBe(false);
  }
});
it("mula solo, online, pintu, dok dan koridor kurier lapang", () => {
  const online = Array.from({ length: 8 }, (_, i) => mulaOnline(i).pos);
  for (const p of online) expect(Math.hypot(p.x - ONLINE_SPAWN.x, p.z - ONLINE_SPAWN.z)).toBeLessThan(SPAWN_RADIUS);
  expect(new Set(online.map((p) => `${p.x},${p.z}`)).size).toBe(8);
  for (const p of [SOLO_START.pos, ONLINE_SPAWN, MOTOR_START, SOLO_START.motor, ...online])
    expect(resolveCircle(p, 0.7, COLLIDERS).hit).toBe(false);
  for (const { id, position, lot, type } of [...DELIVERY_ZONES, ...INDUSTRIAL_ZONES]) {
    expect(resolveCircle(position, 0.35, COLLIDERS).hit, id).toBe(false);
    if (!lot || !DELIVERY_ZONES.some((z) => z.id === id)) continue;
    const end = lot.z + (type === "pickup" ? -20 : 20);
    for (let z = position.z; Math.abs(z - end) > 0.2; z += Math.sign(end - z) * 0.25)
      expect(resolveCircle({ x: position.x, z }, 0.35, COLLIDERS).hit, id).toBe(false);
  }
});
it("lorong trafik mempunyai ruang untuk separuh lebar kenderaan", () => {
  const city = worldColliders();
  const extra = worldColliders("play").filter(
    (b) => !city.some((a) => a.minX === b.minX && a.minZ === b.minZ && a.maxX === b.maxX && a.maxZ === b.maxZ),
  );
  for (const b of extra)
    for (const road of ROAD_LINES)
      for (const lane of [road - LANE_OFFSET, road + LANE_OFFSET]) {
        if (b.minZ < 163 && b.maxZ > -163) expect(lane + 1.15 <= b.minX || lane - 1.15 >= b.maxX).toBe(true);
        if (b.minX < 163 && b.maxX > -163) expect(lane + 1.15 <= b.minZ || lane - 1.15 >= b.maxZ).toBe(true);
      }
});
it("grid memberi keputusan sama seperti carian penuh pada tepi dan sudut", () => {
  const linear = COLLIDERS.slice();
  for (const b of linear) {
    for (const r of [0.35, 0.7, 1.15]) {
      const p = { x: b.minX - 0.2, z: b.maxZ + 0.1 };
      expect(resolveCircle(p, r, COLLIDERS)).toEqual(resolveCircle(p, r, linear));
    }
  }
});
it("pejalan kaki melepasi tiang lampu tanpa terhenti", () => {
  const player = { x: 0, z: 0, vx: 0, vz: 0, onFoot: true };
  let seed = 17;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let people = createPedestrians(24, player, rng);
  for (let i = 0; i < 1200; i++) {
    people = stepPedestrians(people, 0.05, { player, rng, cars: [] });
    for (const p of people) if (p.fade > 0 && resolveCircle(p, 0.2, COLLIDERS).hit) throw Error(JSON.stringify(p));
  }
});
