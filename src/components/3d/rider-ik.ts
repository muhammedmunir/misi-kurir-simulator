import { MathUtils, type Object3D, Quaternion, Vector3 } from "three";
import { type BicycleSet, bicyclePedal, bicycleSetFor } from "./bicycle-motion";
import { SCOOTER_GRIP, SCOOTER_PEG } from "./scooter-layout";

export const RIDER_STEER_ANGLE = 0.22;
export const RIDER_STEER_PIVOT_Z = 0.42;
const Y_AXIS = new Vector3(0, 1, 0);

export function riderTargets(steer: number, quaternius = false, mini = false) {
  const angle = -MathUtils.clamp(steer, -1, 1) * RIDER_STEER_ANGLE;
  const grip = (side: number) => {
    // Sasaran pergelangan di belakang getah hendal, bukan di tengah genggaman.
    const hand = new Vector3(
      side * (mini ? SCOOTER_GRIP.x : quaternius ? 0.33 : 0.29),
      mini ? SCOOTER_GRIP.y : quaternius ? 1.085 : 1.07,
      (mini ? SCOOTER_GRIP.z : quaternius ? 0.265 : 0.31) - RIDER_STEER_PIVOT_Z,
    ).applyAxisAngle(Y_AXIS, angle);
    hand.z += RIDER_STEER_PIVOT_Z;
    return hand;
  };
  return {
    leftHand: grip(1),
    rightHand: grip(-1),
    // Tapak Mixamo berada lebih hampir kepada tulang buku lali dan memanjang ke hadapan.
    leftFoot: mini
      ? new Vector3(SCOOTER_PEG.x, SCOOTER_PEG.y + 0.027, SCOOTER_PEG.z)
      : new Vector3(0.14, quaternius ? 0.316 : 0.279, quaternius ? -0.07 : -0.015),
    rightFoot: mini
      ? new Vector3(-SCOOTER_PEG.x, SCOOTER_PEG.y + 0.027, SCOOTER_PEG.z)
      : new Vector3(-0.14, quaternius ? 0.316 : 0.279, quaternius ? -0.07 : -0.015),
  };
}

/**
 * Sasaran tangan dan kaki basikal (Pelan 041b §C).
 *
 * Mini menunggang basikal Mini (geometri sendiri, Pelan 041d): sasaran dikira
 * daripada set Mini supaya tangan sampai ke pemegang dan kaki sampai ke pedal
 * dengan kayuhan penuh. Set lain kekal seperti dahulu (genggaman 0.03 m lebih
 * dalam, kaki di atas pedal).
 */
export function bicycleTargets(
  steer: number,
  crank: number,
  quaternius: boolean,
  mini = false,
  realistic = false,
  fitted?: BicycleSet,
) {
  const set: BicycleSet = fitted ?? bicycleSetFor(mini);
  const angle = -MathUtils.clamp(steer, -1, 1) * RIDER_STEER_ANGLE;
  const hand = (side: number) => {
    const grip = new Vector3(side * set.grip.x, set.grip.y, set.grip.z - set.front - (mini || realistic ? 0 : 0.03));
    grip.applyAxisAngle(Y_AXIS, angle);
    grip.z += set.front;
    return grip;
  };
  const foot = (side: number) => {
    const pedal = bicyclePedal(side, crank, set);
    if (mini) return new Vector3(pedal.x + side * 0.035, pedal.y + 0.027, pedal.z);
    return new Vector3(pedal.x, pedal.y + (quaternius ? 0.07 : 0.05), pedal.z - 0.045);
  };
  return { leftHand: hand(1), rightHand: hand(-1), leftFoot: foot(1), rightFoot: foot(-1) };
}

/** Kira pose duduk tanpa membawa anjakan atau putaran peralihan ke dalam IK. */
export function withSeatedRider(rider: Object3D, offset: readonly [number, number, number], pose: () => void): void {
  const { x, y, z } = rider.position;
  const yaw = rider.rotation.y;
  rider.position.set(...offset);
  rider.rotation.y = 0;
  try {
    pose();
  } finally {
    rider.position.set(x, y, z);
    rider.rotation.y = yaw;
    rider.updateWorldMatrix(false, true);
  }
}

const EPSILON = 1e-8;
const start = new Vector3();
const joint = new Vector3();
const tip = new Vector3();
const axis = new Vector3();
const bend = new Vector3();
const aim = new Vector3();
const desiredJoint = new Vector3();
const desiredTip = new Vector3();
const worldRotation = new Quaternion();
const inverseParent = new Quaternion();

function aimBone(bone: Object3D, from: Vector3, to: Vector3): void {
  worldRotation.setFromUnitVectors(from.normalize(), to.normalize());
  if (bone.parent) {
    bone.parent.getWorldQuaternion(inverseParent).invert();
    bone.quaternion.premultiply(worldRotation.premultiply(inverseParent).multiply(inverseParent.invert()));
  } else {
    bone.quaternion.premultiply(worldRotation);
  }
  bone.updateWorldMatrix(false, true);
}

/** Selesaikan siku atau lutut dalam ruang dunia tanpa mengubah terjemahan tulang. */
export function solveTwoBoneIK(upper: Object3D, lower: Object3D, end: Object3D, target: Vector3, pole: Vector3): void {
  upper.getWorldPosition(start);
  lower.getWorldPosition(joint);
  end.getWorldPosition(tip);
  const upperLength = start.distanceTo(joint);
  const lowerLength = joint.distanceTo(tip);
  if (upperLength < EPSILON || lowerLength < EPSILON) return;

  axis.subVectors(target, start);
  const distance = axis.length();
  if (distance < EPSILON) axis.subVectors(joint, start);
  axis.normalize();
  const reach = MathUtils.clamp(
    distance,
    Math.max(EPSILON, Math.abs(upperLength - lowerLength)),
    upperLength + lowerLength,
  );
  bend.subVectors(pole, start).addScaledVector(axis, -bend.dot(axis));
  if (bend.lengthSq() < EPSILON) {
    bend.set(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0);
    bend.addScaledVector(axis, -bend.dot(axis));
  }
  bend.normalize();

  const along = (upperLength ** 2 - lowerLength ** 2 + reach ** 2) / (2 * reach);
  const height = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
  desiredJoint.copy(axis).multiplyScalar(along).addScaledVector(bend, height);
  desiredTip.copy(start).addScaledVector(axis, reach);
  aimBone(upper, aim.subVectors(joint, start), desiredJoint);

  lower.getWorldPosition(joint);
  end.getWorldPosition(tip);
  aimBone(lower, aim.subVectors(tip, joint), desiredTip.sub(joint));
}
