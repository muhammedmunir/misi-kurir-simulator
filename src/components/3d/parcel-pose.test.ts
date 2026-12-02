import { Matrix4, Vector3 } from "three";
import { expect, it } from "vitest";
import { chestParcelPose } from "./parcel-pose";

it("mengikat pusat kotak di hadapan dada tanpa bergantung pada tangan", () => {
  const pose = new Matrix4();
  chestParcelPose(new Vector3(0.1, 1.3, -0.02), new Vector3(0, -0.12, 0.38), new Vector3(1, 1, 0.6), pose);
  const center = new Vector3().setFromMatrixPosition(pose);
  expect(center.x).toBeCloseTo(0.1);
  expect(center.y).toBeCloseTo(1.18);
  expect(center.z).toBeCloseTo(0.36);
  expect(new Vector3(0, 0, 0.16).applyMatrix4(pose).z).toBeCloseTo(0.456);
});
