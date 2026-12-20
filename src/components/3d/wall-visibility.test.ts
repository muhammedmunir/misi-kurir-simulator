import { Box3, Vector3 } from "three";
import { expect, it } from "vitest";
import { behindWall } from "./wall-visibility";

const wall = new Box3(new Vector3(-3, 0, -3), new Vector3(3, 6, 3));
it.each([
  [0, 10],
  [0, -10],
  [10, 0],
  [-10, 0],
])("dinding legap dari %s,%s", (x, z) => {
  const eye = new Vector3(x, 3, z);
  const box = new Box3().setFromCenterAndSize(new Vector3(-x, 3, -z), new Vector3(6, 6, 6));
  expect(behindWall(eye, box, wall)).toBe(true);
  box.max.y = 13;
  expect(behindWall(eye, box, wall)).toBe(false);
});
it("kekalkan tepi terjulur, dinding sendiri dan pandangan dari dalam", () => {
  const eye = new Vector3(0, 3, 10);
  const box = new Box3(new Vector3(-2, 0, -12), new Vector3(8, 5, -6));
  expect(behindWall(eye, box, wall)).toBe(false);
  expect(behindWall(eye, wall, wall)).toBe(false);
  expect(behindWall(new Vector3(0, 2, 0), box, wall)).toBe(false);
});
