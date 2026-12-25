import { COLLIDERS } from "@/components/3d/player/colliders";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { resolveCircle } from "@/components/3d/world-collision";
import { expect, it } from "vitest";
import { LEBAR_PAPAN, PAPAN_IKLAN, tiangPapan } from "./papan-iklan";

it("tiang papan iklan pejal, tidak bertindih dengan benda lain, dan papannya di luar jalan", () => {
  const tiang = tiangPapan();
  const lain = COLLIDERS.filter((k) => !tiang.some((t) => t.minX === k.minX && t.minZ === k.minZ));
  expect(COLLIDERS.length - lain.length).toBe(PAPAN_IKLAN.length * 2);
  for (const t of tiang)
    expect(resolveCircle({ x: (t.minX + t.maxX) / 2, z: (t.minZ + t.maxZ) / 2 }, 0.8, lain).hit).toBe(false);
  const garisan = [...ROAD_LINES, WORLD_RING, -WORLD_RING];
  for (const { x, z, rotY } of PAPAN_IKLAN)
    for (const s of [-1, 1]) {
      const [px, pz] = [x + (s * Math.cos(rotY) * LEBAR_PAPAN) / 2, z - (s * Math.sin(rotY) * LEBAR_PAPAN) / 2];
      for (const g of garisan) {
        expect(Math.abs(px - g)).toBeGreaterThan(ROAD_WIDTH / 2);
        expect(Math.abs(pz - g)).toBeGreaterThan(ROAD_WIDTH / 2);
      }
    }
});
