import { Vector3 } from "three";
import { expect, it } from "vitest";
import { trafficCarSize } from "./car-models";
import { cabin, drivingTargets } from "./driving";
import { bicycleTargets } from "./rider-ik";

// Ukuran daripada GLB selepas normalisasi 1.75 m (pinggul ke ubun, jumlah paha dan betis).
it.each([
  ["lelaki", 0.839, 0.814],
  ["perempuan", 0.843, 0.81],
] as const)("ruang kepala, rim dan jangkauan pedal %s", (_, height, leg) => {
  for (const model of ["sedan", "hatchback-sports", "delivery", "delivery-flat"]) {
    const id = `car-kit/${model}`;
    const c = cabin(id);
    expect(c.hip + height).toBeLessThan(trafficCarSize(id).h - 0.132);
    for (const steer of [-1, -0.25, 0, 0.25, 1]) {
      const pose = drivingTargets(c, steer);
      for (const hand of [pose.leftHand, pose.rightHand]) {
        expect(hand.distanceTo(new Vector3(c.x, c.wheelY, c.wheelZ))).toBeCloseTo(0.167, 6);
      }
    }
  }
  for (let n = 0; n < 72; n++) {
    const p = bicycleTargets(0.4, (n * Math.PI) / 36, false);
    for (const foot of [p.leftFoot, p.rightFoot]) {
      foot.y += 0.046;
      const hip = new Vector3(Math.sign(foot.x) * 0.087, 0.965, -0.23);
      expect(hip.distanceTo(foot)).toBeLessThan(leg - 0.005);
    }
  }
});
