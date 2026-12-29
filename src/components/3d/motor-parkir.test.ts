import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { BUTIK, GERAI, GUNTING } from "@/malam/tempat";
import { expect, it } from "vitest";
import { blockPlacements, placementFootprint } from "./city-blocks";
import { motorParkir } from "./motor-parkir";
import { ROAD_LINES } from "./road-tiles";
import { worldColliders } from "./world-collision";

const motor = motorParkir();
const kotak = motor.map(placementFootprint);

it("ada deretan motosikal di banyak kedai, dan susunannya tetap", () => {
  expect(motor.length).toBeGreaterThan(40);
  expect(motorParkir()).toEqual(motor);
});

it("tiada yang di jalan, di kaki lima atau bertindih dengan benda lain", () => {
  for (const k of kotak)
    for (const garis of ROAD_LINES)
      for (const [a, b] of [
        [k.minX, k.maxX],
        [k.minZ, k.maxZ],
      ])
        expect(a > garis + 6.1 || b < garis - 6.1, JSON.stringify(k)).toBe(true);
  const pejal = blockPlacements()
    .filter((p) => p.solid)
    .map(placementFootprint);
  for (const [i, a] of kotak.entries())
    for (const b of [...pejal, ...kotak.slice(i + 1)])
      expect(a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ, JSON.stringify(a)).toBe(false);
});

it("tempat berinteraksi dan parkir kekal lapang", () => {
  const titik = [
    ...DELIVERY_ZONES.flatMap((z) => [z.position, ...(z.parking ? [z.parking] : [])]),
    ...[GUNTING, BUTIK, ...GERAI].flatMap((t) => [t.position, t.parking]),
  ];
  for (const t of titik)
    for (const m of motor) expect(Math.hypot(m.x - t.x, m.z - t.z), JSON.stringify(t)).toBeGreaterThan(2.4);
});

it("pejal untuk pemain", () => {
  const semua = worldColliders("play");
  for (const k of kotak) expect(semua).toContainEqual(k);
});
