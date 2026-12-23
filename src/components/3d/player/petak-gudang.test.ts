import { carBody, resolveCar } from "@/vehicles/car";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { expect, it } from "vitest";
import { ROAD_LINES, ROAD_WIDTH } from "../road-tiles";
import { MOTOR_RADIUS, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { PETAK_BESAR, PETAK_KECIL, petakGudang } from "./petak-gudang";

it.each(VEHICLE_CATALOG.map((m) => [m.id, m] as const))("%s menunggu di luar jalan dan bebas halangan", (id, m) => {
  const p = petakGudang(id);
  const besar = m.kind === "kereta" || m.kind === "van" || m.kind === "lori";
  const badan = m.kind === "van" || m.kind === "lori" ? carBody(m.kind) : undefined;
  const letak = { x: p.x, z: p.z, heading: p.heading };
  expect(besar ? resolveCar(letak, COLLIDERS, badan).hit : resolveCircle(letak, MOTOR_RADIUS, COLLIDERS).hit).toBe(
    false,
  );
  for (const garis of ROAD_LINES)
    for (const [pusat, separuh] of [
      [p.x, p.halfX],
      [p.z, p.halfZ],
    ])
      expect(Math.abs(pusat - garis) - separuh).toBeGreaterThan(ROAD_WIDTH / 2);
});

it("kereta boleh dipandu lurus dari kedua-dua sisi pintu ke dinding gudang", () => {
  for (const x of [15, 20, 24.9])
    for (let z = 7; z < 10.5; z += 0.25) expect(resolveCar({ x, z, heading: 0 }, COLLIDERS).hit).toBe(false);
});

it("kedua-dua petak dekat dengan pintu, tidak bertindih dan tidak menghalang pintu", () => {
  const pintu = { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z - WAREHOUSE.depth / 2 };
  for (const p of [PETAK_BESAR, PETAK_KECIL]) {
    expect(Math.hypot(p.x - pintu.x, p.z - pintu.z)).toBeLessThan(11);
    expect(p.x + p.halfX).toBeLessThan(pintu.x - 1.5);
  }
  expect(PETAK_BESAR.x + PETAK_BESAR.halfX).toBeLessThan(PETAK_KECIL.x - PETAK_KECIL.halfX);
});
