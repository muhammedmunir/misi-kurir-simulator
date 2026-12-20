import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { expect, it } from "vitest";
import { furnishLot, neighbourhoods } from "./neighbourhood";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "./road-tiles";

it.each(neighbourhoods)("lot %i,%i (%s) bebas jalan, stesen dan zon", (x, z, kind) => {
  for (const { position: p } of [...DELIVERY_ZONES, ...CHARGE_STATIONS, ...FUEL_STATIONS]) {
    expect(Math.max(Math.abs(p.x - x), Math.abs(p.z - z))).toBeGreaterThan(20);
  }
  let n = 0;
  furnishLot(kind, (g) => {
    n += (g.index?.count ?? g.attributes.position.count) / 3;
    g.computeBoundingBox();
    const b = g.boundingBox;
    if (!b) throw Error(kind);
    for (const line of [-WORLD_RING, ...ROAD_LINES, WORLD_RING]) {
      for (const [origin, min, max] of [
        [x, b.min.x, b.max.x],
        [z, b.min.z, b.max.z],
      ]) {
        expect(origin + max < line - ROAD_WIDTH / 2 || origin + min > line + ROAD_WIDTH / 2).toBe(true);
      }
    }
    g.dispose();
  });
  expect(n).toBeLessThanOrEqual(4000);
});
