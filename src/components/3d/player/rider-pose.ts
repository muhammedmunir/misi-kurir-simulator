import { useGameStateStore } from "@/store/gamestate";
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
import { type Cabin, drivingTargets, steeringAngle } from "../driving";
import { type JenisTopi, jenisTopi } from "../jenis-topi";
import { boarding } from "../motor-transition";
import { rideFit, steerPoint } from "../ride-fit";
import { RIDER_STEER_ANGLE, bicycleTargets, riderTargets, solveTwoBoneIK, withSeatedRider } from "../rider-ik";
import { RIDER_PEG, SCOOTER_SEAT } from "../scooter-layout";
import { pakaiTopiRingan } from "../topi-ringan";
import { GROUND_Y } from "./constants";
import { seatYFor } from "./frame";
import { playerMutable } from "./state";
import { gayaTopiPemain } from "./topi-pemain";

/** Penunggang sentiasa dalam klip menunggang. */
const RIDER_CLIP = courierClip({ riding: true, speed: 0, carrying: false });

export function pickRiderClip() {
  return RIDER_CLIP;
}

/** Cari tulang punggung dan empat rantai dari akar model; null jika rig tidak sepadan. */
export function findRiderRig(root: Object3D) {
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

/** Watak rupa baharu: tapak tangan sebenar, jari dan topi keledar. */
type Person = {
  genggam: [number | null, number | null];
  topi: false | JenisTopi;
  gayaTopi: string;
  angkatTopi: number;
  sisiTopi(sisi: number, hasil: Vector3): Vector3;
};
const personOf = (root: Object3D) => root.userData.watak as Person | undefined;

/** Pergelangan diletakkan supaya hendal berada di pangkal jari, bukan di dalam tulang tangan. */
export function reachPalm(target: Vector3, side: number, yaw: number, wheel: boolean): void {
  target.x -= 0.084 * Math.sin(yaw) - (wheel ? side * 0.03 : 0);
  target.y += wheel ? 0.016 : 0.045;
  target.z -= 0.084 * Math.cos(yaw);
}

/** Paksi roda stereng dalam ruang kenderaan; condongnya sama dengan 0.49 rad dalam `drivingTargets`. */
const PAKSI_STERENG = new Vector3(0, -Math.sin(0.49), Math.cos(0.49));
/** Tangan mengikut sebahagian pusingan rim, kemudian rim menggelongsor di dalam genggaman. */
const IKUT_RIM = 0.7;
const TIADA_PUTARAN = new Quaternion();
const putarStereng = new Quaternion();
const pusatStereng = new Vector3();

/** Hendal model baharu: titik genggam diputar pada paksi kemudi sebenar. */
function gripFit(left: Vector3, right: Vector3, steer: number): void {
  const fit = rideFit.current;
  if (!fit?.grip || !fit.axis) return;
  steerPoint(fit.axis, steer, left.set(fit.grip.x, fit.grip.y, fit.grip.z));
  steerPoint(fit.axis, steer, right.set(-fit.grip.x, fit.grip.y, fit.grip.z));
}

/** Basikal rupa ringan: buku lali melepasi pelana, di hadapan peti. */
const LINTAS_BASIKAL_ASAS = { y: 1, z: -0.24 };
const kutubLutut = new Vector3();
const shoulder = new Vector3();
const wrist = new Vector3();
/** Penunggang berlengan pendek duduk ke hadapan paling jauh sebanyak ini (m). */
const MAJU_MAKS = 0.12;
/**
 * Condongkan badan setakat yang perlu supaya kedua-dua tangan sampai dengan siku masih bengkok. Bahu berpusing bersama
 * hendal, dan baki jarak yang tidak dapat dicapai dengan condong ditutup dengan duduk lebih ke hadapan.
 */
export function leanToGrip(
  rig: Pick<NonNullable<ReturnType<typeof findRiderRig>>, "leftArm" | "rightArm" | "spine" | "spine1" | "head">,
  motor: Object3D,
  left: Vector3,
  right: Vector3,
  akar?: Object3D,
  belok = 0,
) {
  if (belok) {
    rig.spine.rotateY(belok);
    rig.head?.rotateY(-belok);
    rig.spine.updateWorldMatrix(false, true);
  }
  let maju = 0;
  for (let i = 0; i < 16; i++) {
    let short = 0;
    for (const [arm, hand] of [
      [rig.leftArm, left],
      [rig.rightArm, right],
    ] as const) {
      const length = arm[1].position.length() + arm[2].position.length();
      motor.localToWorld(wrist.copy(hand).add({ x: 0, y: 0.045, z: -0.084 }));
      short = Math.max(short, arm[0].getWorldPosition(shoulder).distanceTo(wrist) - length * 0.955);
    }
    if (short < 0.002) return;
    if (akar && i >= 6 && maju < MAJU_MAKS) {
      const z = Math.min(short * 1.05, MAJU_MAKS - maju);
      maju += z;
      akar.position.z += z;
      akar.updateWorldMatrix(false, true);
      continue;
    }
    const step = Math.min(0.09, short * 1.1);
    rig.spine.rotateX(step * 0.65);
    rig.spine1.rotateX(step * 0.35);
    rig.head?.rotateX(-step * 0.8);
    rig.spine.updateWorldMatrix(false, true);
  }
}

/** Tapak rig baharu menghadap paha semasa berdiri; hendal motor memerlukan tapak menghala ke bawah. */
const palmTwist = new Quaternion();
export const turnPalm = (side: number) => palmTwist.setFromAxisAngle(new Vector3(0, 1, 0), (-side * Math.PI) / 2);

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
  const fit = rideFit.current;
  const driver = ctx.driver && (fit?.cabin ?? ctx.driver);
  const person = personOf(root);
  if (person) {
    person.genggam.fill(driver ? 0.75 : 0.85);
    person.topi = !driver && (fit?.topi ?? "penuh");
    person.gayaTopi = gayaTopiPemain();
  } else pakaiTopiRingan(root, jenisTopi(useGameStateStore.getState().activeVehicleId), gayaTopiPemain());
  const support = realistic && !driver ? 1 - MathUtils.smoothstep(Math.abs(playerMutable.motor.speed), 0.05, 1.25) : 0;
  const solvePose = () => {
    rig.spine.rotateX(
      driver
        ? 0.045
        : mini
          ? bicycle
            ? 0.2
            : 0
          : (quaternius ? QUATERNIUS_FORWARD_LEAN : RIDER_FORWARD_LEAN) +
            (bicycle ? (realistic ? 0.2 : 0.11) : 0) +
            (fit?.lean ?? 0),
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
      const seatZ = driver
        ? driver.seatZ
        : fit?.seat
          ? fit.seat.z
          : bicycle
            ? bicycleSetFor(mini).seat.z
            : SCOOTER_SEAT.z;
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
        ? bicycleTargets(playerMutable.transition ? 0 : motorSteer, crank, quaternius, mini, realistic, fit?.bicycle)
        : riderTargets(motorSteer, quaternius, mini || realistic);
    if (!driver) gripFit(leftHand, rightHand, playerMutable.transition && bicycle ? 0 : motorSteer);
    if (realistic && !driver) {
      if (bicycle) {
        // 96 mm sole + 11 mm pedal surface, less the 50 mm in bicycleTargets.
        leftFoot.y += 0.057;
        rightFoot.y += 0.057;
      } else {
        const peg = fit?.peg ?? RIDER_PEG;
        rightFoot.set(-peg.x, peg.y + 0.117, peg.z - 0.055);
        leftFoot.set(peg.x, peg.y + 0.117, peg.z - 0.055);
      }
      leftFoot.lerp(riderScratch.otherHip.set(bicycle ? 0.245 : 0.289, 0.046, -0.084), support);
    }
    if (fit?.grip && !driver)
      leanToGrip(
        rig,
        motorGroup,
        leftHand,
        rightHand,
        root,
        playerMutable.transition ? 0 : -motorSteer * RIDER_STEER_ANGLE,
      );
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
          if (person && driver) {
            // Tangan mengikut rim: dikira pada stereng lurus, kemudian diputar bersama pada paksi stereng.
            target.copy(drivingTargets(driver, 0)[side === 1 ? "leftHand" : "rightHand"]);
            reachPalm(target, side, 0, true);
            target.sub(pusatStereng.set(driver.x, driver.wheelY, driver.wheelZ));
            target.applyQuaternion(putarStereng.setFromAxisAngle(PAKSI_STERENG, steeringAngle(motorSteer) * IKUT_RIM));
            target.add(pusatStereng);
          } else if (person) reachPalm(target, side, yaw, false);
          else {
            target.x -= 0.055 * Math.sin(yaw);
            target.y += 0.0095;
            target.z -= 0.055 * Math.cos(yaw);
          }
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
        arm && !(person && driver) ? -motorSteer * RIDER_STEER_ANGLE : 0,
        0,
      );
      chain[1].getWorldQuaternion(riderScratch.endRotation).invert();
      chain[2].quaternion
        .setFromEuler(riderScratch.endEuler)
        .premultiply(person && driver && arm ? putarStereng : TIADA_PUTARAN)
        .premultiply(riderScratch.motorRotation)
        .premultiply(riderScratch.endRotation);
      if (person && arm && !driver) chain[2].quaternion.multiply(turnPalm(side));
    }
  };
  if (person) person.angkatTopi = 0;
  if (!playerMutable.transition) {
    solvePose();
    return;
  }
  const endHip = new Vector3();
  const endFeet = [new Vector3(), new Vector3()];
  let seatedHipY = 0;
  withSeatedRider(rider, riderOffset, () => {
    solvePose();
    rig.leftLeg[2].getWorldPosition(endFeet[0]);
    rig.rightLeg[2].getWorldPosition(endFeet[1]);
    seatedHipY = rig.hips.getWorldPosition(endHip).y;
  });
  if (realistic) root.position.multiplyScalar(playerMutable.seatBlend);
  blendRiderPose(root);
  const footHip = (bicycle || realistic) && !mini && poseState.footRoot?.getObjectByName(rig.hips.name);
  if (footHip) {
    // Guna tinggi pinggul kedua-dua pose, bukan tinggi akar atau hasil campuran putaran tulang.
    const standingHipY =
      footHip.getWorldPosition(riderScratch.hipPosition).y - playerMutable.transitionPosition.y + GROUND_Y;
    const blendedHipY = rig.hips.getWorldPosition(riderScratch.hipPosition).y;
    if (!realistic) {
      rider.position.y += MathUtils.lerp(standingHipY, seatedHipY, playerMutable.seatBlend) - blendedHipY;
      return;
    }
    const t = playerMutable.transition;
    const { up, phase, push, advance, lead, trail, grip: hendal, angle: swing } = boarding(t, !!driver);
    // Topi dipakai sebelum memegang hendal, dan ditanggalkan selepas hendal dilepaskan. Selepas jatuh ia masih di kepala.
    const bertopi = !!person?.topi && !(t.kind === "mounting" && t.angkat);
    if (person && bertopi) person.angkatTopi = up ? 1 - phase(0.05, 0.23) : phase(0.79, 0.96);
    const pegangTopi = !bertopi ? 0 : up ? phase(0, 0.06) - phase(0.23, 0.35) : phase(0.7, 0.8) - phase(0.94, 1);
    const grip = !bertopi ? hendal : up ? phase(0.23, 0.36) : 1 - phase(0.66, 0.77);
    const angle = swing * (fit?.cabin?.swing ?? 1);
    const origin = motorGroup.worldToLocal((up && t.kind === "mounting" ? t.side : t.end).clone());
    const sign = Math.sign(origin.x);
    const truck = driver && driver.hip > 1;
    const through = fit ? !!fit.stepThrough : useGameStateStore.getState().activeVehicleId === "gen-2-matic";
    const hinge = fit?.cabin?.hinge ?? (driver ? driver.seatZ + 0.7 : 0);
    const latchAt = fit?.cabin ? fit.cabin.door - 0.13 : 1.02;
    const seated = motorGroup.worldToLocal(endHip);
    const pelvis = origin.clone();
    pelvis.y += 0.92;
    // Penunggang menolak dari kaki luar. Pemandu merendah di bawah bingkai sebelum duduk.
    const dip = up ? phase(0, 0.15) - phase(0.24, 0.38) : phase(0.62, 0.81) - phase(0.86, 1);
    const arc = Math.sin(Math.PI * push);
    // Pinggul menjauh daripada titik lintasan supaya lutut tidak terlipat habis di bawah badan.
    const lintas = !driver && (fit ? fit.lintas : bicycle && LINTAS_BASIKAL_ASAS);
    const angkat = lintas ? MathUtils.smoothstep(Math.sin(Math.PI * lead), 0, 0.7) : 0;
    const undur = through ? -0.27 : 0.13;
    pelvis.x += (seated.x - origin.x) * push;
    pelvis.z += (seated.z - origin.z) * push + advance;
    pelvis.y += (seated.y - pelvis.y) * push;
    if (driver) {
      pelvis.y -= (driver.hip < 0.6 ? 0.16 : 0.085) * dip;
      pelvis.y += (truck ? 0.076 : driver.hip < 0.6 ? 0.035 : 0.055) * arc;
      pelvis.z -= 0.18 * (up ? phase(0.155, 0.222) - phase(0.25, 0.37) : phase(0.63, 0.75) - phase(0.812, 0.857));
      pelvis.y +=
        (truck ? 0.112 : 0.082) * (up ? phase(0.5, 0.63) - phase(0.69, 0.8) : phase(0.2, 0.31) - phase(0.37, 0.5));
      pelvis.y -= 0.124 * Math.sin(Math.PI * MathUtils.smoothstep(push, 0, 0.39));
      rig.spine.rotateX(0.48 * arc + 0.32 * dip);
      rig.head?.rotateX(0.23 * arc);
    } else {
      pelvis.y -= 0.058 * arc + 0.021 * (up ? phase(0, 0.18) - phase(0.35, 0.5) : phase(0.53, 0.68) - phase(0.83, 1));
      pelvis.z += lintas ? undur * angkat : 0.078 * arc;
      rig.spine.rotateX(0.44 * Math.sin(Math.PI * lead));
      rig.spine1.rotateZ(-0.22 * arc);
      rig.spine.rotateY(-sign * 0.4 * grip * (1 - push));
    }
    const feet = endFeet.map((end, i) => {
      const side = i === 0 ? 1 : -1;
      const first = side !== sign;
      const step = first ? lead : trail;
      const start = origin.clone().add(new Vector3(side * 0.094, 0.096, 0));
      const goal = motorGroup.worldToLocal(end);
      if (driver && !first) {
        const floor = new Vector3(sign * (driver.edge - 0.24), goal.y, driver.seatZ + 0.34);
        const onto = up ? phase(0.432, 0.63) : 1 - phase(0.37, 0.568);
        const off = up ? phase(0.756, 0.9) : 1 - phase(0.1, 0.244);
        const foot = start.lerp(floor, onto).lerp(goal, off);
        foot.y += 0.164 * Math.sin(Math.PI * onto) + 0.046 * Math.sin(Math.PI * off);
        return foot;
      }
      if (driver && first) {
        const tread = new Vector3(sign * (driver.edge - 0.17), truck ? 0.596 : 0.36, driver.seatZ + 0.22);
        const onto = up ? phase(0.26, 0.432) : 1 - phase(0.568, 0.74);
        const off = up ? phase(0.63, 0.8) : 1 - phase(0.2, 0.37);
        const foot = start.lerp(tread, onto).lerp(goal, off);
        foot.y += 0.095 * Math.sin(Math.PI * onto) + (truck ? 0.197 : 0.11) * Math.sin(Math.PI * off);
        foot.z += (truck ? 0.012 : 0.088) * Math.sin(Math.PI * off);
        return foot;
      }
      if (!driver && !first) {
        const plant = up ? phase(0, 0.2) : 1 - phase(0.82, 1);
        start.x += (lintas ? sign * 0.05 : 0.16) * plant;
        start.y += 0.06 * Math.sin(Math.PI * plant);
        start.z += (lintas ? undur * 0.62 : -0.045) * plant;
      }
      const swing = Math.sin(Math.PI * step);
      if (!driver && first) {
        // Lintas hanya setelah kasut melepasi pelana.
        const foot = start.lerp(goal, MathUtils.smoothstep(step, 0.18, 0.82));
        if (lintas) {
          foot.y = MathUtils.lerp(foot.y, lintas.y, angkat);
          foot.z = MathUtils.lerp(foot.z, lintas.z, angkat);
        } else if (through) {
          // Lintasi lantai rata di antara pangkal pelana dan perisai depan.
          const clearance = MathUtils.smoothstep(swing, 0, 0.78);
          foot.y += 0.617 * clearance;
          foot.z = MathUtils.lerp(foot.z, 0.072, clearance);
        } else {
          foot.y += 1.1 * swing ** 0.8;
          foot.z -= 0.181 * swing;
        }
        return foot;
      }
      const foot = start.lerp(goal, step);
      foot.y += 0.085 * swing;
      return foot;
    });
    const current = motorGroup.worldToLocal(rig.hips.getWorldPosition(new Vector3()));
    rider.position.add(pelvis.sub(current));
    const hands = driver
      ? drivingTargets(driver, 0)
      : bicycle
        ? bicycleTargets(0, crank, false, false, true, fit?.bicycle)
        : riderTargets(0, false, true);
    if (!driver) gripFit(hands.leftHand, hands.rightHand, 0);
    for (const [i, chain] of [rig.leftLeg, rig.rightLeg, rig.leftArm, rig.rightArm].entries()) {
      const arm = i >= 2;
      const side = i % 2 === 0 ? 1 : -1;
      const target = arm ? (side === 1 ? hands.leftHand : hands.rightHand) : feet[i];
      let weight = 1;
      if (arm) {
        weight = grip;
        if (driver) {
          const outside = side === sign;
          const latch = up ? phase(0, 0.15) - phase(0.17, 0.22) : phase(0.815, 0.845) - phase(0.86, 1);
          const pull = up ? phase(0.63, 0.76) - phase(0.93, 1) : phase(0, 0.11) - phase(0.29, 0.42);
          if (outside) {
            const length = 0.36;
            const door = new Vector3(
              sign * (driver.edge - 0.048 - 0.124 * Math.cos(angle) + length * Math.sin(angle)),
              driver.belt - (truck ? 0.01 : 0.085),
              hinge - 0.124 * Math.sin(angle) - length * Math.cos(angle),
            );
            target.lerp(door, pull);
          }
          if (!outside) {
            const rail = new Vector3(
              sign * (driver.edge + 0.24 * (1 - push)),
              truck ? 1.48 : driver.belt + 0.1,
              driver.seatZ + 0.54 - 1.13 * (1 - push) ** 4,
            );
            target.lerp(rail, 1 - push);
            target.lerp(
              new Vector3(
                sign * (driver.edge + 0.095 + latchAt * Math.sin(angle)),
                driver.belt - 0.117,
                hinge - latchAt * Math.cos(angle),
              ),
              latch,
            );
            weight = up ? phase(0, 0.145) : 1 - phase(0.86, 1);
          } else weight = up ? phase(0.34, 0.62) : 1 - phase(0.37, 0.65);
        }
        if (person) reachPalm(target, side, 0, !!driver);
        else {
          target.y += 0.0095;
          target.z -= 0.055;
        }
        target.lerp(motorGroup.worldToLocal(chain[2].getWorldPosition(new Vector3())), 1 - weight);
        if (person && pegangTopi > 0)
          target.lerp(motorGroup.worldToLocal(person.sisiTopi(side, new Vector3())), pegangTopi);
      }
      const pole = riderScratch.pole.copy(target);
      pole.z += arm ? -0.55 : 0.62;
      pole.y += arm ? -0.33 : 0.12;
      pole.x += side * (arm ? (driver ? 0.11 : 0.42) : driver ? 0.11 : 0.54);
      if (arm && !driver && side === sign) {
        pole.x += sign * 0.54 * (1 - push) * (1 - pegangTopi);
        pole.z += 1.05 * (1 - push) * (1 - pegangTopi);
      }
      if (lintas && !arm) {
        // Lutut ke hadapan dan ke atas; menjelang duduk ia menghala ke kutub pose menunggang.
        pole.copy(target).add(kutubLutut.set(side * (through ? 0.1 : 0.4), through ? 0.55 : 0.2, 0.55));
        pole.lerp(
          kutubLutut.set(side * (bicycle ? 0.24 : 0.425), 0.68, 0.62),
          up ? phase(0.66, 1) : 1 - phase(0, 0.34),
        );
      }
      if (!fit && through && !driver && i === 0) pole.x += 0.58 * Math.sin(Math.PI * lead);
      if (!lintas && i === 0 && !driver && !through) pole.x -= 2.15 * (1 - MathUtils.smoothstep(lead, 0.23, 0.61));
      if (i === 0 && driver) pole.y += 0.7 * Math.sin(Math.PI * (up ? phase(0.46, 0.84) : phase(0.16, 0.54)));
      if (driver && i === 0) pole.z -= 0.28 * dip;
      if (driver && i === 2) pole.x -= 0.53 * (1 - push);
      if (driver && arm && side === sign) pole.x -= side * 0.24;
      solveTwoBoneIK(...chain, motorGroup.localToWorld(target), motorGroup.localToWorld(pole));
      chain[1].getWorldQuaternion(riderScratch.endRotation).invert();
      const rotation = riderScratch.endRotation.multiply(riderScratch.motorRotation);
      if (arm) rotation.multiply(new Quaternion().setFromEuler(riderScratch.endEuler.set(-1.4, 0, 0)));
      if (person && arm && !driver) rotation.multiply(turnPalm(side));
      if (person && arm) person.genggam[i - 2] = 0.8 * weight;
      chain[2].quaternion.slerp(rotation, weight);
    }
  }
}
