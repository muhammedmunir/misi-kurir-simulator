/** Pose menunggang bagi pemain dalam talian: sama seperti pemain tempatan, tanpa membaca keadaan pemain. */
import { KOD_ASAL } from "@/online/gaya-topi";
import * as THREE from "three";
import { leanToGrip, reachPalm, turnPalm } from "../player/rider-pose";
import { type RideFit, steerPoint } from "../ride-fit";
import { RIDER_STEER_ANGLE, bicycleTargets, solveTwoBoneIK } from "../rider-ik";
import type { Watak } from "./orang";

const V = () => new THREE.Vector3();
const [kiri, kanan, kakiKiri, kakiKanan, pinggul, lain, kutub] = Array.from({ length: 7 }, V);
const putaran = new THREE.Quaternion();
const induk = new THREE.Quaternion();
const sudut = new THREE.Euler(0, 0, 0, "YXZ");

/** `motor` ialah induk kepada `akar`; kelajuan menentukan sama ada sebelah kaki menongkat di jalan. */
export function poseJauh(
  w: Watak,
  akar: THREE.Object3D,
  motor: THREE.Object3D,
  fit: RideFit,
  { laju, steer, engkol, topi = KOD_ASAL }: { laju: number; steer: number; engkol: number; topi?: string },
) {
  if (!fit.seat || !fit.grip || !fit.axis) return;
  const t = w.tulang;
  const basikal = !!fit.bicycle;
  const tongkat = 1 - THREE.MathUtils.smoothstep(laju, 0.05, 1.25);
  const rantai = (a: string, b: string, c: string, s: number) => [t[`${a}${s}`], t[`${b}${s}`], t[`${c}${s}`]] as const;
  const rig = {
    spine: t.spine,
    spine1: t.spine,
    head: t.head,
    leftArm: rantai("shoulder", "elbow", "wrist", 1),
    rightArm: rantai("shoulder", "elbow", "wrist", -1),
  };
  const leftLeg = rantai("hip", "knee", "ankle", 1);
  const rightLeg = rantai("hip", "knee", "ankle", -1);
  w.genggam.fill(0.85);
  w.topi = fit.topi ?? "penuh";
  w.gayaTopi = topi;
  rig.spine.rotateX(THREE.MathUtils.degToRad(14) + (basikal ? 0.2 : 0) + (fit.lean ?? 0));
  rig.spine.rotateZ(tongkat * 0.115);
  rig.head.rotateX(basikal ? -0.26 : -0.16);
  akar.updateWorldMatrix(true, true);
  leftLeg[0].getWorldPosition(pinggul);
  rightLeg[0].getWorldPosition(lain);
  motor.worldToLocal(pinggul.lerp(lain, 0.5));
  akar.position.x += tongkat * (basikal ? 0.065 : 0.125) - pinggul.x;
  akar.position.y +=
    fit.seat.y + 0.065 + 0.078 * Math.sin(Math.PI * tongkat) - tongkat * (basikal ? 0.13 : 0.083) - pinggul.y;
  akar.position.z +=
    fit.seat.z - (basikal ? 0 : 0.035 * (1 - tongkat)) + tongkat * (basikal ? 0.238 : 0.135) - pinggul.z;
  akar.updateWorldMatrix(false, true);

  steerPoint(fit.axis, steer, kiri.set(fit.grip.x, fit.grip.y, fit.grip.z));
  steerPoint(fit.axis, steer, kanan.set(-fit.grip.x, fit.grip.y, fit.grip.z));
  if (fit.bicycle) {
    const s = bicycleTargets(steer, engkol, false, false, true, fit.bicycle);
    kakiKiri.copy(s.leftFoot).y += 0.057;
    kakiKanan.copy(s.rightFoot).y += 0.057;
  } else if (fit.peg) {
    kakiKiri.set(fit.peg.x, fit.peg.y + 0.117, fit.peg.z - 0.055);
    kakiKanan.set(-fit.peg.x, fit.peg.y + 0.117, fit.peg.z - 0.055);
  }
  kakiKiri.lerp(lain.set(basikal ? 0.245 : 0.289, 0.096, -0.084), tongkat);
  leanToGrip(rig, motor, kiri, kanan, akar, -steer * RIDER_STEER_ANGLE);
  motor.getWorldQuaternion(putaran);
  const yaw = -steer * RIDER_STEER_ANGLE;
  for (const [r, sasar, sisi, lengan] of [
    [rig.leftArm, kiri, 1, true],
    [rig.rightArm, kanan, -1, true],
    [leftLeg, kakiKiri, 1, false],
    [rightLeg, kakiKanan, -1, false],
  ] as const) {
    if (lengan) {
      kutub.set(sasar.x * 1.5, 0.9, -0.4);
      reachPalm(sasar, sisi, yaw, false);
    } else kutub.set(sisi * (basikal ? 0.24 : 0.425), 0.68, 0.62);
    solveTwoBoneIK(...r, motor.localToWorld(sasar), motor.localToWorld(kutub));
    r[1].getWorldQuaternion(induk).invert();
    r[2].quaternion
      .setFromEuler(sudut.set(lengan ? -1.4 : 0, lengan ? yaw : 0, 0))
      .premultiply(putaran)
      .premultiply(induk);
    if (lengan) r[2].quaternion.multiply(turnPalm(sisi));
  }
}
