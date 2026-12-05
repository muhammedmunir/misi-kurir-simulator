import { blockPlacements, placementFootprint } from "@/components/3d/city-blocks";
import { type Rect, worldColliders } from "@/components/3d/world-collision";
import { describe, expect, it } from "vitest";
import { FUEL_STATIONS } from "./fuel-stations";

function overlaps(a: Rect, b: Rect) {
  return a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
}

describe("tapak stesen minyak", () => {
  it.each(FUEL_STATIONS)("$name tidak bertindih dengan bangunan atau halangan dunia", ({ position }) => {
    const { x, z } = position;
    const lot = { minX: x - 7, maxX: x + 7, minZ: z - 6, maxZ: z + 6 };
    const obstacles = [...worldColliders(), ...blockPlacements().map(placementFootprint)];
    expect(Math.max(Math.abs(x) + 7, Math.abs(z) + 6)).toBeLessThanOrEqual(160);
    expect(obstacles.filter((obstacle) => overlaps(lot, obstacle))).toEqual([]);
  });
});
