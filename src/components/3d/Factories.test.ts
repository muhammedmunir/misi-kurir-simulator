import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { expect, it } from "vitest";
import { factoryGeometry, factoryObstacleStart } from "./Factories";
import { buildingObstacles } from "./camera-collision";
it("tiga profil kilang dengan satu kelompok setiap lot", () => {
  const heights = new Set<number>();
  for (const i of [0, 1, 2]) {
    const g = factoryGeometry(i);
    g.computeBoundingBox();
    heights.add(g.boundingBox?.max.y ?? 0);
    expect(g.groups).toHaveLength(0);
    expect((g.index?.count ?? 0) / 3).toBeLessThanOrEqual(6000);
    expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
    g.dispose();
  }
  expect(heights.size).toBe(3);
});

it("indeks halangan kilang merujuk lot kilang yang betul", () => {
  const boxes = buildingObstacles();
  const start = factoryObstacleStart();
  expect(boxes).toHaveLength(start + INDUSTRIAL_ZONES.length);
  INDUSTRIAL_ZONES.forEach(({ lot }, i) => {
    const box = boxes[start + i];
    expect((box.minX + box.maxX) / 2).toBeCloseTo(lot?.x ?? Number.NaN);
    expect((box.minZ + box.maxZ) / 2).toBeCloseTo(lot?.z ?? Number.NaN);
  });
});
