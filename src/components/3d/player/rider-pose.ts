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
import { RIDER_PEG, SCOOTER_SEAT } from "../scooter-layout";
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
  const head = hips.getObjectByName("head");
  const baseRotations = [
    ...new Set([spine, spine1, ...(head ? [head] : []), ...leftArm, ...rightArm, ...leftLeg, ...rightLeg]),
  ].map((bone) => [bone, bone.quaternion.clone()] as const);
  return { hips, head, leftArm, rightArm, leftLeg, rightLeg, spine, spine1, baseRotations, posed: false };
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
  const support = realistic && !driver ? 1 - MathUtils.smoothstep(Math.abs(playerMutable.motor.speed), 0.05, 1.25) : 0;
  const solvePose = () => {
    rig.spine.rotateX(
      driver
        ? 0.045
        : mini
          ? bicycle
            ? 0.2
            : 0
          : (quaternius ? QUATERNIUS_FORWARD_LEAN : RIDER_FORWARD_LEAN) + (bicycle ? (realistic ? 0.2 : 0.11) : 0),
    );
    rig.spine1.rotateZ(playerMutable.motorLean * 0.18 + support * 0.115);
    if (realistic && rig.head) {
      rig.head.rotateY(-playerMutable.motorSteer * (driver ? 0.34 : 0.23));
      rig.head.rotateX(driver ? -0.03 : bicycle ? -0.26 : -0.16);
    }
    if (mini || realistic) {
      const { hipPosition, otherHip } = riderScratch;
      rig.leftLeg[0].getWorldPosition(hipPosition);
      rig.rightLeg[0].getWorldPosition(otherHip);
      rider.worldToLocal(hipPosition.lerp(otherHip, 0.5));
      const seatZ = driver ? driver.seatZ : bicycle ? bicycleSetFor(mini).seat.z : SCOOTER_SEAT.z;
      root.position.set(
        (driver?.x ?? support * (bicycle ? 0.065 : 0.125)) - hipPosition.x - riderOffset[0],
        (driver?.hip ??
          seatYFor(bicycle, mini) + 0.065 + 0.078 * Math.sin(Math.PI * support) - support * (bicycle ? 0.13 : 0.083)) -
          hipPosition.y -
          riderOffset[1],
        seatZ -
          (realistic && !driver && !bicycle ? 0.035 * (1 - support) : 0) +
          support * (bicycle ? 0.238 : 0.135) -
          hipPosition.z -
          riderOffset[2],
      );
      if (!realistic && playerMutable.transition) root.position.multiplyScalar(playerMutable.seatBlend);
    }
    const motorSteer = playerMutable.motorSteer;
    const { leftHand, rightHand, leftFoot, rightFoot } = driver
      ? drivingTargets(driver, motorSteer)
      : bicycle
        ? bicycleTargets(playerMutable.transition ? 0 : motorSteer, crank, quaternius, mini, realistic)
        : riderTargets(motorSteer, quaternius, mini || realistic);
    if (realistic && !driver) {
      if (bicycle) {
        // 96 mm sole + 11 mm pedal surface, less the 50 mm in bicycleTargets.
        leftFoot.y += 0.057;
        rightFoot.y += 0.057;
      } else {
        const peg = RIDER_PEG;
        rightFoot.set(-peg.x, peg.y + 0.117, peg.z - 0.055);
        leftFoot.set(peg.x, peg.y + 0.117, peg.z - 0.055);
      }
      leftFoot.lerp(riderScratch.otherHip.set(bicycle ? 0.245 : 0.289, 0.046, -0.084), support);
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
        if (arm) {
          // Local palm centre, rotated by the same wrist pitch and yaw as the mesh.
          const yaw = -motorSteer * RIDER_STEER_ANGLE;
          target.x -= 0.055 * Math.sin(yaw);
          target.y += 0.0095;
          target.z -= 0.055 * Math.cos(yaw);
        }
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
  const endFeet = [new Vector3(), new Vector3()];
  let seatedHipY = 0;
  withSeatedRider(rider, riderOffset, () => {
    solvePose();
    rig.leftLeg[2].getWorldPosition(endFeet[0]);
    rig.rightLeg[2].getWorldPosition(endFeet[1]);
    seatedHipY = rig.hips.getWorldPosition(riderScratch.hipPosition).y;
  });
  if (realistic) root.position.multiplyScalar(playerMutable.seatBlend);
  blendRiderPose(root);
  const footHip = (bicycle || realistic) && !mini && poseState.footRoot?.getObjectByName(rig.hips.name);
  if (footHip) {
    // Guna tinggi pinggul kedua-dua pose, bukan tinggi akar atau hasil campuran putaran tulang.
    const standingHipY =
      footHip.getWorldPosition(riderScratch.hipPosition).y - playerMutable.transitionPosition.y + GROUND_Y;
    const blendedHipY = rig.hips.getWorldPosition(riderScratch.hipPosition).y;
    if (realistic && !driver) {
      // Angkat kaki kiri merentasi pelana sebelum menurunkannya ke pemijak.
      const blend = playerMutable.seatBlend;
      const lift = Math.sin(Math.PI * MathUtils.smoothstep(blend, 0.25, 1));
      rider.position.y +=
        0.115 * lift + (bicycle ? 0 : 0.048 * Math.sin(Math.PI * MathUtils.smoothstep(blend, 0.66, 1)));
    } else if (realistic && driver) {
      const duck = Math.sin(Math.PI * playerMutable.seatBlend);
      rig.spine.rotateX(0.34 * duck);
      rig.head?.rotateX(0.19 * duck);
      rider.position.y -= (driver.hip < 0.6 ? 0.13 : -0.105) * duck;
    }
    rider.position.y += MathUtils.lerp(standingHipY, seatedHipY, playerMutable.seatBlend) - blendedHipY;
    if (realistic) {
      const t = playerMutable.seatBlend;
      const transition = playerMutable.transition;
      const start = transition.kind === "mounting" ? transition.side : transition.end;
      for (const [i, leg] of [rig.leftLeg, rig.rightLeg].entries()) {
        const side = i === 0 ? 1 : -1;
        const target = motorGroup.worldToLocal(endFeet[i]);
        const origin = motorGroup.worldToLocal(start.clone());
        origin.x += side * 0.094;
        origin.y += 0.096;
        if (driver) {
          // Lift each shoe over the sill before extending it towards the pedals.
          const lead = origin.x * side < 0 ? 0.09 : -0.09;
          const step = t + lead * Math.sin(Math.PI * t);
          target.lerpVectors(origin, target, step);
          target.y += Math.sin(Math.PI * step) * (driver.hip > 1 ? 0.28 : 0.24);
          target.z += Math.sin(Math.PI * step) * 0.066;
        } else if (i === 0) {
          // The foot must clear both the saddle and the box behind it.
          const lift = Math.sin(Math.PI * t) ** 0.86;
          const across = MathUtils.smoothstep(t, 0.02, 0.79);
          target.lerpVectors(origin, target, across);
          target.y += 1.085 * lift;
          target.z -= 0.09 * lift;
        } else {
          target.lerpVectors(origin, target, t);
          target.y += 0.068 * Math.sin(2 * Math.PI * t) ** 2;
        }
        const pole = riderScratch.pole.copy(target);
        pole.z += 0.6;
        pole.x += side * (driver ? 0.05 : 0.45);
        solveTwoBoneIK(...leg, motorGroup.localToWorld(target), motorGroup.localToWorld(pole));
        leg[1].getWorldQuaternion(riderScratch.endRotation).invert();
        leg[2].quaternion.copy(riderScratch.endRotation).multiply(riderScratch.motorRotation);
      }
    }
  }
}
