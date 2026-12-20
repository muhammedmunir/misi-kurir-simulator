import { expect, it } from "vitest";
import { buildCar } from "./car-geometry";
import { trafficCarSize } from "./car-models";
import { cabin } from "./driving";

it.each(["sedan", "hatchback-sports", "delivery", "delivery-flat"])("engsel %s tetap pada kedua-dua sisi", (id) => {
  const model = `car-kit/${id}`;
  const { body, windows, wheel, swing } = buildCar(model, true);
  const { position: p, doorPanel } = body.attributes;
  const hinge = trafficCarSize(model).w / 2 - 0.048;
  const z = cabin(model).seatZ + 0.7;
  const vertices = Array.from({ length: p.count }, (_, i) => i).filter((i) => doorPanel.getX(i) > 0);
  expect(vertices.length).toBeGreaterThan(0);
  for (const side of [-1, 1]) {
    for (const angle of [0.15, 0.9, 1.74]) {
      swing(side, angle);
      const dist = vertices.map((i) => Math.hypot(p.getX(i) - side * hinge, p.getZ(i) - z));
      expect(Math.min(...dist)).toBeLessThan(0.05);
      expect(Math.max(...dist)).toBeCloseTo(1.22, 1);
      if (angle === 1.74) expect(Math.max(...vertices.map((i) => side * p.getX(i)))).toBeGreaterThan(hinge + 1.17);
    }
  }
  swing(0, 0);
  expect(vertices.every((i) => p.getX(i) === 0 && p.getZ(i) === 0)).toBe(true);
  const tris = (g: typeof body) => (g.index?.count ?? g.attributes.position.count) / 3;
  expect(tris(body) + tris(windows) + 4 * tris(wheel)).toBeLessThanOrEqual(6000);
  for (const g of [body, windows, wheel]) g.dispose();
});
