import { Euler, type Group, MathUtils, type Object3D, Quaternion, Vector3 } from "three";
import { bicycleSetFor } from "../bicycle-motion";
import { CHARACTER_SETS, type RIG_BONES, useCharacterSet } from "../character-style";
import { courierClip } from "../courier-anim";
/**
 * Pose penunggang (Pelan 039).
 *
 * Penunggang sentiasa dalam klip menunggang; rantai tulang lengan dan kaki
 * diselesaikan dengan IK supaya tangan sampai ke pemegang dan kaki ke picak.
 * Fail ini adalah daun: ia hanya membaca `courier-anim` dan `character-style`,
 * bukan stor React. Objekscrik dikongsi dengan `PlayerController` supaya tiada
 * alokasi baharu setiap frame.
 */
import { type Cabin, drivingTargets } from "../driving";
import { RIDER_STEER_ANGLE, bicycleTargets, riderTargets, solveTwoBoneIK, withSeatedRider } from "../rider-ik";
import { SCOOTER_SEAT } from "../scooter-layout";
import { GROUND_Y } from "./constants";
import { seatYFor } from "./frame";
import { playerMutable } from "./state";

/** Penunggang sentiasa dalam klip menunggang. */
const RIDER_CLIP = courierClip({ riding: true, speed: 0, carrying: false });

export function pickRiderClip() {
  return RIDER_CLIP;
}

/** Cari tulang punggung dan empat rantai dari akar model; null jika rig tidak sepadan. */
function findRiderRig(root: Object3D) {
  const set = useCharacterSet.getState().id;
  const bones = CHARACTER_SETS[set].bones;
  const hips = root
    .getObjectsByProperty("type", "Bone")
    .find(
      (bone) =>
        bone.children.length > 1 && (set === "asal" ? bone.name.endsWith(bones.hips) : bone.name === bones.hips),
    );
  if (!hips) return null;
  const prefix = hips.name.slice(0, -bones.hips.length);
  // Sesetengah tulang Mixamo ada nama pendua; semak hierarki rantai sebenar.
  type Role = keyof typeof RIG_BONES;
  const bone = (parent: Object3D | undefined, role: Role) => parent?.getObjectByName(prefix + bones[role]);
  const chain = (a: Role, b: Role, c: Role) => {
    const upper = bone(hips, a);
    const lower = bone(upper, b);
    const end = bone(lower, c);
    return upper && lower && end ? ([upper, lower, end] as const) : null;
  };
  const leftArm = chain("leftArm", "leftForeArm", "leftHand");
  const rightArm = chain("rightArm", "rightForeArm", "rightHand");
  const leftLeg = chain("leftUpLeg", "leftLeg", "leftFoot");
  const rightLeg = chain("rightUpLeg", "rightLeg", "rightFoot");
  const spine = bone(hips, "spine");
  const spine1 = set === "mini" ? spine : bone(spine, "spine1");
  if (!leftArm || !rightArm || !leftLeg || !rightLeg || !spine || !spine1) return null;
  const baseRotations = [...new Set([spine, spine1, ...leftArm, ...rightArm, ...leftLeg, ...rightLeg])].map(
    (bone) => [bone, bone.quaternion.clone()] as const,
  );
  return { hips, leftArm, rightArm, leftLeg, rightLeg, spine, spine1, baseRotations, posed: false };
}

/** Objekscrik IK: digunakan semula setiap frame supaya tiada alokasi baharu. */
const riderScratch = {
  pole: new Vector3(),
  hipPosition: new Vector3(),
  otherHip: new Vector3(),
  endRotation: new Quaternion(),
  motorRotation: new Quaternion(),
  endEuler: new Euler(0, 0, 0, "YXZ"),
};

/** Condongan badan ke hadapan (rad) untuk setiap set watak. */
const RIDER_FORWARD_LEAN = MathUtils.degToRad(14);
const QUATERNIUS_FORWARD_LEAN = MathUtils.degToRad(35);

/** Campuran pose berjalan kaki ↔ pose duduk semasa peralihan naik/turun. */
type PoseBlend = {
  foot: Object3D;
  rider: Object3D;
  pairs: { from: Object3D; to: Object3D; rotation: Quaternion; position: Vector3 }[];
  applied: boolean;
};

/** Keadaan pose yang dimiliki modul ini: akar kurier berjalan dan rig penunggang. */
const poseState = {
  footRoot: null as Object3D | null,
  blend: null as PoseBlend | null,
  riderRig: null as { root: Object3D; rig: ReturnType<typeof findRiderRig> } | null,
};

/** Rekod akar kurier berjalan kaki; dipanggil sebelum pose parsel setiap bingkai. */
export function setWalkingRoot(root: Object3D): void {
  poseState.footRoot = root;
}

/** Campurkan pose penunggang dengan pose berjalan kaki mengikut `seatBlend`. */
function blendRiderPose(root: Object3D): void {
  const foot = poseState.footRoot;
  if (!playerMutable.transition || !foot) return;
  if (poseState.blend?.foot !== foot || poseState.blend.rider !== root) {
    const fromBones = foot.getObjectsByProperty("type", "Bone");
    poseState.blend = {
      foot,
      rider: root,
      pairs: root.getObjectsByProperty("type", "Bone").flatMap((to, i) => {
        const from = fromBones[i];
        return from?.name === to.name ? [{ from, to, rotation: new Quaternion(), position: new Vector3() }] : [];
      }),
      applied: false,
    };
  }
  for (const { from, to, rotation, position } of poseState.blend.pairs) {
    rotation.copy(to.quaternion);
    position.copy(to.position);
    to.quaternion.slerp(from.quaternion, 1 - playerMutable.seatBlend);
    to.position.lerp(from.position, 1 - playerMutable.seatBlend);
  }
  poseState.blend.applied = true;
}

/** Kembalikan setiap putaran tulang ke pose asas sebelum pose baharu disapu. */
export function resetIK(): void {
  const blend = poseState.blend;
  if (blend?.applied) {
    for (const { to, rotation, position } of blend.pairs) {
      to.quaternion.copy(rotation);
      to.position.copy(position);
    }
    blend.applied = false;
  }
  const binding = poseState.riderRig;
  const rig = binding?.rig;
  if (!binding || !rig?.posed) return;
  if (["mini", "realistik"].includes(useCharacterSet.getState().id)) binding.root.position.set(0, 0, 0);
  for (const [bone, base] of rig.baseRotations) bone.quaternion.copy(base);
  rig.posed = false;
}

interface RiderPoseContext {
  /** Kumpulan motor: penunggang ialah anak kepadanya, jadi ikut condong dan stereng. */
  motor: Group;
  /** Kumpulan penunggang; disorok semasa berjalan kaki. */
  rider: Group;
  /** Offset duduk semasa (berbeza untuk motor dan basikal). */
  riderOffset: [number, number, number];
  quaternius: boolean;
  mini: boolean;
  bicycle: boolean;
  /** Putaran engkol basikal untuk sasaran picak. */
  driver: Cabin | null;
  crank: number;
}

/**
 * Pose penunggang (`afterAnimate`): rantai lengan ke pemegang dan kaki ke picak
 * diselesaikan dengan IK. Semasa peralihan, pose duduk dicampur dengan pose
 * berjalan kaki dan tinggi pinggul dibetulkan supaya tidak melompat.
 */
export function poseRider(root: Object3D, ctx: RiderPoseContext): void {
  const { motor: motorGroup, rider, riderOffset, quaternius, mini, bicycle, crank } = ctx;
  if (!rider?.visible) return;
  if (poseState.riderRig?.root !== root) poseState.riderRig = { root, rig: findRiderRig(root) };
  const rig = poseState.riderRig.rig;
  if (!rig) {
    blendRiderPose(root);
    return;
  }

  for (const [bone, base] of rig.baseRotations) base.copy(bone.quaternion);
  rig.posed = true;
  const realistic = useCharacterSet.getState().id === "realistik";
  const driver = ctx.driver;
  const support =
    realistic && !driver && !bicycle ? 1 - MathUtils.smoothstep(Math.abs(playerMutable.motor.speed), 0.05, 1.25) : 0;
  const solvePose = () => {
    rig.spine.rotateX(
      driver
        ? 0.045
        : mini
          ? bicycle
            ? 0.2
            : 0
          : (quaternius ? QUATERNIUS_FORWARD_LEAN : RIDER_FORWARD_LEAN) + (bicycle ? 0.11 : 0),
    );
    rig.spine1.rotateZ(playerMutable.motorLean * 0.18 + support * 0.115);
    if (mini || realistic) {
      const { hipPosition, otherHip } = riderScratch;
      rig.leftLeg[0].getWorldPosition(hipPosition);
      rig.rightLeg[0].getWorldPosition(otherHip);
      rider.worldToLocal(hipPosition.lerp(otherHip, 0.5));
      const seatZ = driver ? driver.seatZ : bicycle ? bicycleSetFor(mini).seat.z : SCOOTER_SEAT.z;
      root.position.set(
        (driver?.x ?? support * 0.125) - hipPosition.x - riderOffset[0],
        (driver?.hip ?? seatYFor(bicycle, mini) + 0.065 - support * 0.094) - hipPosition.y - riderOffset[1],
        seatZ - hipPosition.z - riderOffset[2],
      );
      if (playerMutable.transition) root.position.multiplyScalar(playerMutable.seatBlend);
    }
    const motorSteer = playerMutable.motorSteer;
    const { leftHand, rightHand, leftFoot, rightFoot } = driver
      ? drivingTargets(driver, motorSteer)
      : bicycle
        ? bicycleTargets(playerMutable.transition ? 0 : motorSteer, crank, quaternius, mini)
        : riderTargets(motorSteer, quaternius, mini || realistic);
    if (realistic && !bicycle && !driver) {
      rightFoot.set(-0.222, 0.365, 0.01);
      leftFoot.set(0.222 + support * 0.067, 0.365 - 0.332 * support, 0.01 - support * 0.094);
    }
    motorGroup.getWorldQuaternion(riderScratch.motorRotation);
    for (const [chain, target, arm] of [
      [rig.leftArm, leftHand, true],
      [rig.rightArm, rightHand, true],
      [rig.leftLeg, leftFoot, false],
      [rig.rightLeg, rightFoot, false],
    ] as const) {
      const side = chain === rig.leftArm || chain === rig.leftLeg ? 1 : -1;
      if (driver)
        riderScratch.pole.set(
          driver.x + side * (arm ? 0.38 : 0.13),
          driver.hip + (arm ? 0.01 : 0.17),
          driver.seatZ + (arm ? -0.18 : 0.46),
        );
      else if (realistic && !arm) riderScratch.pole.set(side * (bicycle ? 0.24 : 0.425), 0.68, 0.62);
      else if (mini)
        riderScratch.pole.set(Math.sign(target.x) * (arm ? 0.7 : 0.24), arm ? 0.8 : 0.85, arm ? -0.4 : 0.75);
      else riderScratch.pole.set(arm ? target.x * 1.5 : target.x, arm ? 0.9 : 0.6, arm ? -0.4 : 0.6);
      motorGroup.localToWorld(riderScratch.pole);
      if (realistic) {
        if (arm) target.z -= 0.055;
        else if (bicycle) target.y += 0.046;
      }
      motorGroup.localToWorld(target);
      solveTwoBoneIK(...chain, target, riderScratch.pole);
      if (mini) {
        if (bicycle && !arm) {
          // Tukar orientasi kasut sahaja; titik sentuh pedal tidak bergerak.
          chain[1].getWorldQuaternion(riderScratch.endRotation).invert();
          chain[2].quaternion.copy(riderScratch.endRotation).multiply(riderScratch.motorRotation);
        }
        continue;
      }
      riderScratch.endEuler.set(
        realistic ? (arm ? -1.4 : 0) : arm ? Math.PI / 2 : Math.PI / 2 - 0.18,
        arm ? -motorSteer * RIDER_STEER_ANGLE : 0,
        0,
      );
      chain[1].getWorldQuaternion(riderScratch.endRotation).invert();
      chain[2].quaternion
        .setFromEuler(riderScratch.endEuler)
        .premultiply(riderScratch.motorRotation)
        .premultiply(riderScratch.endRotation);
    }
  };
  if (!playerMutable.transition) {
    solvePose();
    return;
  }
  let seatedHipY = 0;
  withSeatedRider(rider, riderOffset, () => {
    solvePose();
    seatedHipY = rig.hips.getWorldPosition(riderScratch.hipPosition).y;
  });
  blendRiderPose(root);
  const footHip = (bicycle || realistic) && !mini && poseState.footRoot?.getObjectByName(rig.hips.name);
  if (footHip) {
    // Guna tinggi pinggul kedua-dua pose, bukan tinggi akar atau hasil campuran putaran tulang.
    const standingHipY =
      footHip.getWorldPosition(riderScratch.hipPosition).y - playerMutable.transitionPosition.y + GROUND_Y;
    const blendedHipY = rig.hips.getWorldPosition(riderScratch.hipPosition).y;
    if (realistic && !driver) {
      // Angkat kaki kiri merentasi pelana sebelum menurunkannya ke pemijak.
      const lift = Math.sin(Math.PI * playerMutable.seatBlend);
      rig.leftLeg[0].rotateX(-1.12 * lift);
      rig.leftLeg[1].rotateX(0.82 * lift);
      rider.position.y += 0.115 * lift;
    }
    rider.position.y += MathUtils.lerp(standingHipY, seatedHipY, playerMutable.seatBlend) - blendedHipY;
  }
}
