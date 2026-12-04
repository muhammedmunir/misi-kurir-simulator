import { Bone, Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { riderTargets, solveTwoBoneIK, withSeatedRider } from "./rider-ik";

it("menyelesaikan pose duduk yang sama walaupun watak masih di sisi skuter", () => {
  const motor = new Group();
  motor.position.set(3, 0.05, -5);
  motor.rotation.y = 1.1;
  const rider = new Group();
  const upper = new Bone();
  const lower = new Bone();
  const end = new Bone();
  motor.add(rider);
  rider.add(upper);
  upper.add(lower);
  lower.add(end);
  upper.position.set(0.14, 0.5, 0);
  lower.position.y = -0.32;
  end.position.y = -0.29;
  rider.position.set(1.1, -0.05, -0.25);
  rider.rotation.y = -0.7;
  const offset = [0, 0.29, 0.155] as const;
  const target = motor.localToWorld(riderTargets(0, true).leftFoot);
  const pole = motor.localToWorld(new Vector3(0.14, 0.6, 0.6));

  withSeatedRider(rider, offset, () => {
    solveTwoBoneIK(upper, lower, end, target, pole);
    expect(end.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(0.001);
  });

  expect(rider.position.toArray()).toEqual([1.1, -0.05, -0.25]);
  expect(rider.rotation.y).toBe(-0.7);
  rider.position.set(...offset);
  rider.rotation.y = 0;
  expect(end.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(0.001);
});
