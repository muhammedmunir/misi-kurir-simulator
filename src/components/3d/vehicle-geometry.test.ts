import { type BufferGeometry, Matrix4 } from "three";
import { describe, expect, it } from "vitest";
import { buildBicycle } from "./bicycle-geometry";
import { bicycleSetFor } from "./bicycle-motion";
import { buildCar, trafficModel } from "./car-geometry";
import { CAR_MODELS, carModelPath } from "./car-models";
import { buildScooter } from "./scooter-geometry";
import { articulated, block, trim } from "./vehicle-parts";

function triangles(g: BufferGeometry) {
  expect(g.groups.length).toBe(0);
  const vertices = g.getAttribute("position");
  expect(Array.from(vertices.array).every(Number.isFinite)).toBe(true);
  return (g.index?.count ?? vertices.count) / 3;
}

describe("055 A geometri kenderaan", () => {
  it.each([true, false])("basikal termasuk dua roda (Mini %s)", (mini) => {
    const bike = buildBicycle(bicycleSetFor(mini));
    let total = triangles(bike.wheel);
    for (const g of Object.values(bike)) {
      total += triangles(g);
      g.dispose();
    }
    expect(total).toBeLessThanOrEqual(mini ? 3500 : 6000);
  });
  it.each([true, false])("kedua-dua roda motor berputar tanpa mengubah casis (petrol %s)", (petrol) => {
    const model = buildScooter("#17816d", petrol, 0, false, petrol ? "sport-250" : "e-moto-prestasi");
    const parts = [model.chassis, model.steering];
    const before = parts.map((g) => g.attributes.position.array.slice());
    model.spin(Math.PI / 2);
    for (const [i, g] of parts.entries()) {
      const p = g.attributes.position.array;
      expect(p.slice(0, 12)).toEqual(before[i].slice(0, 12));
      expect(p.slice(-12)).not.toEqual(before[i].slice(-12));
    }
    expect(triangles(model.chassis) + triangles(model.steering)).toBeLessThanOrEqual(6000);
    for (const g of parts) g.dispose();
  });
  it.each(["hatchback-sports", "sedan", "delivery", "delivery-flat"])(
    "%s termasuk kaca, empat roda dan muatan",
    (id) => {
      const car = buildCar(`car-kit/${id}`, true, 8);
      expect(triangles(car.body) + triangles(car.windows) + 4 * triangles(car.wheel)).toBeLessThanOrEqual(6000);
      expect(car.body.attributes.lamp.array).toContain(1);
      expect(car.body.attributes.lamp.array).toContain(-1);
      const before = car.body.attributes.position.array.slice(-12);
      car.steer(0.45);
      expect(car.body.attributes.position.array.slice(-12)).not.toEqual(before);
      for (const g of [car.body, car.windows, car.wheel]) g.dispose();
    },
  );
  it.each(CAR_MODELS)("satu geometri trafik termasuk roda %s", (url) => {
    const npc = trafficModel(carModelPath(url), 4);
    expect(triangles(npc.geometry)).toBeLessThanOrEqual(2500);
    expect(npc.motion.count).toBe(4);
    expect(npc.geometry.getAttribute("axle").count).toBe(npc.geometry.getAttribute("position").count);
    npc.geometry.dispose();
    npc.material.dispose();
  });
  it("putaran berulang tidak terkumpul pada bahagian bergerak", () => {
    const { geometry, pose } = articulated([block([0, 0, 0], [1, 1, 1], trim)], [block([0, 0, 2], [1, 1, 1], trim)]);
    const start = geometry.attributes.position.array.slice();
    const m = new Matrix4();
    for (let i = 0; i < 60; i++) pose(0, m.makeRotationX(i));
    pose(0, m.identity());
    expect(geometry.attributes.position.array).toEqual(start);
    geometry.dispose();
  });
});
