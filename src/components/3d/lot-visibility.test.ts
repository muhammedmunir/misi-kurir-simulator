import { expect, it } from "vitest";
import { cityBatches } from "./CityBlocks";
import { cameraObstacles, containing } from "./camera-collision";
import { blockPlacements, placementFootprint } from "./city-blocks";
it("setiap lot blok kekal dalam kelompok legap apabila kamera memasuki lot lain", () => {
  const boxes = cameraObstacles();
  const lots = cityBatches.batches.flatMap(([, b]) => b.obstacles.map((id, j) => ({ id, p: b.placements[j] })));
  expect(lots.length).toBe(blockPlacements().filter((p) => p.solid && p.h >= 2).length);
  for (const { id, p } of lots) {
    expect(boxes[id]).toMatchObject(placementFootprint(p));
    const hidden = containing({ x: p.x, y: 1, z: p.z }, boxes);
    expect(lots.filter((l) => hidden.includes(l.id)).map((l) => l.p)).toEqual([p]);
  }
});
