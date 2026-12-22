import { expect, it } from "vitest";
import { factoryGeometry } from "./Factories";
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
