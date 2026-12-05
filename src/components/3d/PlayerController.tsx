import { carryKind, inHand, takeableFromMotor } from "@/delivery/carry";
import { interactBlocksMotorSwap } from "@/lib/delivery-system";
import { PARKING_BOXES } from "@/lib/delivery-system";
import { getActionButton, getInteractButtonInfo } from "@/lib/interact-button";
import { liveTrafficRects } from "@/lib/npc-traffic";
import { isProfileOpen } from "@/lib/profile-panel";
import { touchInput } from "@/lib/touch";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import { consumeEnergy, energySpeedFactor, lowEnergyPercent } from "@/vehicles/energy";
import { STATION_GUIDANCE_FRACTION, pumpFor, useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { MOTOR_PHYS, stepMotor } from "@/vehicles/motor-physics";
import { type MotorState, canDismount, canMount, checkParking, dismountPosition } from "@/vehicles/motor-state";
import { SCOOTER_BASE_ACCEL } from "@/vehicles/scooter-economy";
import { isRaining, scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef, useState } from "react";
import {
  AdditiveBlending,
  Euler,
  type Group,
  MathUtils,
  type Mesh,
  Object3D,
  Quaternion,
  type SpotLight,
  Vector3,
} from "three";
import { Bicycle } from "./Bicycle";
import { CharacterGLB } from "./CharacterGLB";
import { ScooterGLB } from "./ScooterGLB";
import { BICYCLE_SEAT, advanceBicycle } from "./bicycle-motion";
import { CHARACTER_SETS, type RIG_BONES, useCharacterSet } from "./character-style";
import { SPRINT_FROM, courierClip, footTargetSpeed, stepFootVelocity } from "./courier-anim";
import { MOTOR_TRANSITION_S, motorTransitionProgress } from "./motor-transition";
import { bindParcelRig } from "./parcel-pose";
import { RIDER_STEER_ANGLE, bicycleTargets, riderTargets, solveTwoBoneIK, withSeatedRider } from "./rider-ik";
import { ROAD_WIDTH, WORLD_RING } from "./road-tiles";
import { setScooterRidden } from "./scooter-ride";
import { canSprint, fullStamina, stepStamina } from "./stamina";
import { MOTOR_RADIUS, PLAYER_RADIUS, angleDelta, moveHeading, resolveCircle, worldColliders } from "./world-collision";

// ── Keyboard state ────────────────────────────────────────────────
const keysDown = new Set<string>();

// ── Constants ─────────────────────────────────────────────────────
const MOTOR_START = { x: 2, z: 2 };
/** Asal kumpulan motor: roda (jejari 0.35, pusat +0.3) menyentuh tanah. */
const MOTOR_Y = 0.05;
/** Kaki watak bermula pada y = 0 dalam kumpulannya, jadi tanah = 0. */
const GROUND_Y = 0;
/** Bahagian atas tempat duduk kapcai, dalam koordinat setempat motor. */
const SEAT_TOP = 0.86;
/** Kotak penghantaran di atas rak belakang skuter. */
const BOX_Y = 1.13;
const BOX_Z = -0.62;
/** Kedudukan pinggul penunggang di atas tempat duduk (setempat motor). */
/** Kedudukan tapak kaki penunggang (klip `drive`) supaya punggung di atas tempat duduk. */
const RIDER_OFFSET: [number, number, number] = [0, SEAT_TOP - 0.54, -0.04];
const QUATERNIUS_RIDER_OFFSET: [number, number, number] = [0, 0.29, 0.155];
/** Kadar kamera berjalan kaki menyusul arah hadapan watak (rad/s). */
const VIEW_FOLLOW = 2.5;

const COLLIDERS = worldColliders();

/**
 * Keutamaan useFrame: negatif = berjalan SEBELUM kamera (keutamaan 0), supaya
 * kamera mengikut kedudukan frame ini, bukan frame lepas (punca gegaran).
 * Nilai negatif tidak mengambil alih render R3F.
 */
export const PLAYER_FRAME_PRIORITY = -1;

// ── Player / motor mutable state ──────────────────────────────────
const pos = new Vector3(0, GROUND_Y, 0);
const stopped = { x: 0, z: 0 };
let vel = stopped;
let onFoot = true;
/** Arah pandangan kamera semasa berjalan kaki (heading). */
let viewYaw = 0;
/** Stereng ditapis dan condongan motor (rad); lihat `stepMotor`. */
let motorSteer = 0;
let motorLean = 0;
let vehicleMetres = 0;

export function flushVehicleDistance(): void {
  if (vehicleMetres === 0) return;
  const metres = vehicleMetres;
  vehicleMetres = 0;
  if (useGameStateStore.getState().drainActive(metres)) {
    const model = modelOf(useGameStateStore.getState().activeVehicleId);
    useDeliveryStore
      .getState()
      .notify(
        model?.energy === "petrol" ? "Minyak hampir habis — isi di stesen" : "Bateri lemah — cas di gudang atau stesen",
        Date.now(),
      );
  }
}
/** Masa notis langgar terakhir (ms) supaya mesej tidak berulang setiap frame. */
let lastCrashNotice = 0;
/** Input pendikit terakhir (-1..1), untuk bunyi enjin. */
let lastThrottle = 0;
/** Laju berjalan kaki semasa (m/s), untuk animasi. */
let footSpeed = 0;
let stamina = fullStamina;

function clearSprintInput(): void {
  keysDown.delete("ShiftLeft");
  keysDown.delete("ShiftRight");
  touchInput.sprint = false;
}
/** The motor stays wherever it was left. */
const motor: MotorState = { x: MOTOR_START.x, z: MOTOR_START.z, heading: 0, speed: 0 };
type MotorTransition =
  | { kind: "mounting"; elapsed: number; start: Vector3; side: Vector3; end: Vector3; approachTime: number }
  | { kind: "dismounting"; elapsed: number; start: Vector3; end: Vector3 };
let transition: MotorTransition | null = null;
const transitionPosition = new Vector3();
let seatBlend = 0;
let transitionHeading = 0;

export function finishMotorTransition(): void {
  const active = transition;
  if (!active) return;
  transition = null;
  if (active.kind === "dismounting") {
    useDeliveryStore.getState().recordParking(checkParking(motor, PARKING_BOXES), Date.now());
  }
}

// ── World state for save/load ─────────────────────────────────────
export interface WorldState {
  pos: { x: number; z: number };
  onFoot: boolean;
  motor: { x: number; z: number; heading: number };
}

export function parkActiveAtWarehouse(): void {
  Object.assign(motor, MOTOR_START, { heading: 0, speed: 0 });
  motorSteer = 0;
  motorLean = 0;
}

export function getWorldState(): WorldState {
  return {
    pos: { x: pos.x, z: pos.z },
    onFoot,
    motor: { x: motor.x, z: motor.z, heading: motor.heading },
  };
}

export function restoreWorld(w: WorldState): void {
  useFuelStation.setState({ station: null });
  vehicleMetres = 0;
  transition = null;
  onFoot = w.onFoot;
  const edge = WORLD_RING + ROAD_WIDTH / 2;
  const inside = (value: number) => MathUtils.clamp(value, -edge, edge);
  motor.x = inside(w.motor.x);
  motor.z = inside(w.motor.z);
  motor.heading = w.motor.heading;
  motor.speed = 0;
  motorSteer = 0;
  motorLean = 0;
  viewYaw = w.motor.heading;
  vel = stopped;
  footSpeed = 0;
  stamina = fullStamina;
  clearSprintInput();
  pos.set(inside(w.pos.x), onFoot ? GROUND_Y : MOTOR_Y, inside(w.pos.z));
}

// Exposed for camera, HUD and touch controls
export const playerState = {
  getPosition: () => pos,
  /** Arah pandangan kamera: viewYaw semasa berjalan, arah motor semasa memandu. */
  getHeading: () => (transition ? transitionHeading : onFoot ? viewYaw : motor.heading),
  getSpeed: () => motor.speed,
  getStamina: () => stamina,
  getThrottle: () => lastThrottle,
  isOnFoot: () => onFoot,
  motorTransition: () => transition?.kind ?? null,
  getCameraPosition: () => (transition ? transitionPosition : pos),
  getCameraSeatBlend: () => (transition ? seatBlend : Number(!onFoot)),
  isNearMotor: () => onFoot && canMount(pos, motor),
};

function toggleMotor(): void {
  if (onFoot) {
    if (!canMount(pos, motor)) return;
    const beside = resolveCircle(dismountPosition(motor), PLAYER_RADIUS, COLLIDERS);
    const side = new Vector3(beside.x, GROUND_Y, beside.z);
    const start = pos.clone();
    const approachTime = start.distanceTo(side) / 2.5;
    onFoot = false;
    clearSprintInput();
    motor.speed = 0;
    pos.set(motor.x, MOTOR_Y, motor.z);
    transition = { kind: "mounting", elapsed: 0, start, side, end: pos.clone(), approachTime };
    transitionPosition.copy(start);
    transitionHeading = viewYaw;
    seatBlend = 0;
    return;
  }
  if (!canDismount(motor.speed)) {
    useDeliveryStore.getState().notify("Berhenti dulu sebelum turun motor", Date.now());
    return;
  }
  flushVehicleDistance();
  const start = pos.clone();
  onFoot = true;
  motor.speed = 0;
  const step = dismountPosition(motor);
  const safe = resolveCircle(step, PLAYER_RADIUS, COLLIDERS);
  pos.set(safe.x, GROUND_Y, safe.z);
  vel = stopped;
  footSpeed = 0;
  viewYaw = motor.heading;
  transition = { kind: "dismounting", elapsed: 0, start, end: pos.clone() };
  transitionPosition.copy(start);
  transitionHeading = motor.heading;
  seatBlend = 1;
}

/**
 * One interaction (E key or touch action button): delivery first; if the
 * delivery result does not consume the press, mount/dismount the motor.
 */
export function performInteract(): void {
  if (interactPaused()) return;
  const now = Date.now();
  const { result } = useDeliveryStore.getState().interact(now, { onFoot, vehicle: vehicleLabel() });
  if (interactBlocksMotorSwap(result?.action ?? null)) return;
  const store = useDeliveryStore.getState();
  if (onFoot && canMount(pos, motor)) {
    // Di sebelah motor: letak barang dahulu, kemudian ambil parsel, barulah naik.
    if (inHand(store.session).length > 0) {
      store.stowCarry(now);
      return;
    }
    if (takeableFromMotor(store.session, motor)) {
      store.takeFromMotor({ x: motor.x, z: motor.z }, now);
      return;
    }
  }
  const station = availablePump();
  if (station) {
    flushVehicleDistance();
    useFuelStation.setState({ station });
    return;
  }
  toggleMotor();
}

/** Penunggang sentiasa dalam klip menunggang. */
const RIDER_CLIP = courierClip({ riding: true, speed: 0, carrying: false });
function pickRiderClip() {
  return RIDER_CLIP;
}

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
  const spine1 = bone(spine, "spine1");
  if (!leftArm || !rightArm || !leftLeg || !rightLeg || !spine || !spine1) return null;
  const baseRotations = [spine, spine1, ...leftArm, ...rightArm, ...leftLeg, ...rightLeg].map(
    (bone) => [bone, bone.quaternion.clone()] as const,
  );
  return { hips, leftArm, rightArm, leftLeg, rightLeg, spine, spine1, baseRotations, posed: false };
}

const riderPole = new Vector3();
const riderHipPosition = new Vector3();
const riderEndRotation = new Quaternion();
const riderMotorRotation = new Quaternion();
const riderEndEuler = new Euler(0, 0, 0, "YXZ");
const RIDER_FORWARD_LEAN = MathUtils.degToRad(14);

/** Klip animasi kurier berjalan kaki setiap frame. */
function pickCourierClip() {
  return courierClip(
    {
      riding: false,
      speed: footSpeed,
      carrying: inHand(useDeliveryStore.getState().session).length > 0,
    },
    useCharacterSet.getState().id,
  );
}

/** Konteks motor untuk butang tindakan (sama keutamaan dengan performInteract). */
function vehicleLabel() {
  return modelOf(useGameStateStore.getState().activeVehicleId)?.energy === "manusia" ? "basikal" : "motor";
}

function interactPaused() {
  const { session, handoverPreview } = useDeliveryStore.getState();
  return (
    transition ||
    isProfileOpen() ||
    useFuelStation.getState().station ||
    handoverPreview ||
    session.panelOpen ||
    session.handover ||
    session.summary
  );
}

function availablePump() {
  if (!onFoot) return undefined;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  const model = modelOf(activeVehicleId);
  if (!vehicle || !model) return undefined;
  return pumpFor(pos, { full: vehicle.fuel >= vehicle.specs.fuelCapacity, human: model.energy === "manusia" });
}

export function readActionButton() {
  if (interactPaused()) return { label: "Tunggu...", enabled: false };
  const session = useDeliveryStore.getState().session;
  return getActionButton(getInteractButtonInfo(session, Date.now()), {
    onFoot,
    nearMotor: onFoot && canMount(pos, motor),
    atPump: !!availablePump(),
    vehicle: vehicleLabel(),
    speed: motor.speed,
    carrying: inHand(session).length > 0,
    canTake: takeableFromMotor(session, motor) !== null,
  });
}

// ── Component ─────────────────────────────────────────────────────
/** Lampu skuter hanya menyala ketika ditunggang (motor diparkir = lampu padam). */
const HEADLIGHT_INTENSITY = 70;

function ScooterLights() {
  const spot = useRef<SpotLight>(null);
  const cone = useRef<Mesh>(null);
  // Intensiti 0 (bukan unmount/visible) supaya bilangan lampu adegan tetap — elak kompil semula shader.
  useFrame(() => {
    const on = !onFoot;
    if (spot.current) spot.current.intensity = on ? HEADLIGHT_INTENSITY : 0;
    if (cone.current) cone.current.visible = on;
  });
  const [target] = useState(() => {
    const aim = new Object3D();
    aim.position.set(0, -0.25, 6.8);
    return aim;
  });

  return (
    <group name="scooter-lights">
      <primitive object={target} />
      <spotLight
        ref={spot}
        name="scooter-headlight"
        position={[0, 0.61, 0.84]}
        target={target}
        color="#ffe3b5"
        intensity={0}
        distance={24}
        angle={0.29}
        penumbra={0.78}
        castShadow={false}
      />
      <mesh
        ref={cone}
        visible={false}
        position={[0, 0.39, 2.24]}
        rotation={[-1.42, 0, 0]}
        userData={{ noShadow: true }}
      >
        <coneGeometry args={[0.62, 2.85, 24, 1, true]} />
        <meshBasicMaterial color="#ffe3b5" transparent opacity={0.055} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function PlayerController() {
  const groupRef = useRef<Group>(null);
  const scooterLightsOn = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const motorRef = useRef<Group>(null);
  const riderRef = useRef<Group>(null);
  const quaternius = useCharacterSet((s) => s.id === "quaternius");
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const bicycle = activeId === STARTER_VEHICLE_ID;
  const bicycleMotion = useRef({ wheel: 0, crank: 0 });
  const motorOffset = quaternius ? QUATERNIUS_RIDER_OFFSET : RIDER_OFFSET;
  const riderOffset: [number, number, number] = bicycle
    ? [0, motorOffset[1] + BICYCLE_SEAT.y - SEAT_TOP, motorOffset[2] + BICYCLE_SEAT.z + 0.04]
    : motorOffset;
  const boxRefs = useRef<(Group | null)[]>([]);
  const sackRef = useRef<Group>(null);
  const parcelRef = useRef<Group>(null);
  const parcelRig = useRef<{ root: Object3D; update: ReturnType<typeof bindParcelRig> }>(null);

  function resetParcel() {
    parcelRig.current?.update?.reset();
  }

  function poseParcel(root: Object3D) {
    footRoot.current = root;
    const parcel = parcelRef.current;
    if (transition || !parcel?.parent || !groupRef.current?.visible) return;
    const kind = carryKind(inHand(useDeliveryStore.getState().session).length);
    if (kind === "none") return;
    if (parcelRig.current?.root !== root) {
      parcelRig.current = { root, update: bindParcelRig(root, useCharacterSet.getState().id) };
    }
    parcel.visible = parcelRig.current.update?.update(parcel.parent, parcel.matrix, kind) ?? false;
    parcel.matrixWorldNeedsUpdate = true;
  }

  const footRoot = useRef<Object3D>(null);
  const poseBlend = useRef<{
    foot: Object3D;
    rider: Object3D;
    pairs: { from: Object3D; to: Object3D; rotation: Quaternion; position: Vector3 }[];
    applied: boolean;
  }>(null);

  function blendRiderPose(root: Object3D) {
    const foot = footRoot.current;
    if (!transition || !foot) return;
    if (poseBlend.current?.foot !== foot || poseBlend.current.rider !== root) {
      const fromBones = foot.getObjectsByProperty("type", "Bone");
      poseBlend.current = {
        foot,
        rider: root,
        pairs: root.getObjectsByProperty("type", "Bone").flatMap((to, i) => {
          const from = fromBones[i];
          return from?.name === to.name ? [{ from, to, rotation: new Quaternion(), position: new Vector3() }] : [];
        }),
        applied: false,
      };
    }
    for (const { from, to, rotation, position } of poseBlend.current.pairs) {
      rotation.copy(to.quaternion);
      position.copy(to.position);
      to.quaternion.slerp(from.quaternion, 1 - seatBlend);
      to.position.lerp(from.position, 1 - seatBlend);
    }
    poseBlend.current.applied = true;
  }

  const riderRig = useRef<{ root: Object3D; rig: ReturnType<typeof findRiderRig> }>(null);

  function resetIK() {
    const blend = poseBlend.current;
    if (blend?.applied) {
      for (const { to, rotation, position } of blend.pairs) {
        to.quaternion.copy(rotation);
        to.position.copy(position);
      }
      blend.applied = false;
    }
    const rig = riderRig.current?.rig;
    if (!rig?.posed) return;
    for (const [bone, base] of rig.baseRotations) bone.quaternion.copy(base);
    rig.posed = false;
  }

  function poseRider(root: Object3D) {
    const motorGroup = motorRef.current;
    const rider = riderRef.current;
    if (!rider?.visible || !motorGroup) return;
    if (riderRig.current?.root !== root) riderRig.current = { root, rig: findRiderRig(root) };
    const rig = riderRig.current.rig;
    if (!rig) {
      blendRiderPose(root);
      return;
    }

    for (const [bone, base] of rig.baseRotations) base.copy(bone.quaternion);
    rig.posed = true;
    const solvePose = () => {
      rig.spine.rotateX((quaternius ? MathUtils.degToRad(35) : RIDER_FORWARD_LEAN) + (bicycle ? 0.11 : 0));
      rig.spine1.rotateZ(-motorLean * 0.4);
      const { leftHand, rightHand, leftFoot, rightFoot } = bicycle
        ? bicycleTargets(transition ? 0 : motorSteer, bicycleMotion.current.crank, quaternius)
        : riderTargets(motorSteer, quaternius);
      motorGroup.getWorldQuaternion(riderMotorRotation);
      for (const [chain, target, arm] of [
        [rig.leftArm, leftHand, true],
        [rig.rightArm, rightHand, true],
        [rig.leftLeg, leftFoot, false],
        [rig.rightLeg, rightFoot, false],
      ] as const) {
        riderPole.set(arm ? target.x * 1.5 : target.x, arm ? 0.9 : 0.6, arm ? -0.4 : 0.6);
        motorGroup.localToWorld(riderPole);
        motorGroup.localToWorld(target);
        solveTwoBoneIK(...chain, target, riderPole);
        riderEndEuler.set(arm ? Math.PI / 2 : Math.PI / 2 - 0.18, arm ? -motorSteer * RIDER_STEER_ANGLE : 0, 0);
        chain[1].getWorldQuaternion(riderEndRotation).invert();
        chain[2].quaternion.setFromEuler(riderEndEuler).premultiply(riderMotorRotation).premultiply(riderEndRotation);
      }
    };
    if (!transition) {
      solvePose();
      return;
    }
    let seatedHipY = 0;
    withSeatedRider(rider, riderOffset, () => {
      solvePose();
      seatedHipY = rig.hips.getWorldPosition(riderHipPosition).y;
    });
    blendRiderPose(root);
    const footHip = bicycle && footRoot.current?.getObjectByName(rig.hips.name);
    if (footHip) {
      // Guna tinggi pinggul kedua-dua pose, bukan tinggi akar atau hasil campuran putaran tulang.
      const standingHipY = footHip.getWorldPosition(riderHipPosition).y - transitionPosition.y + GROUND_Y;
      const blendedHipY = rig.hips.getWorldPosition(riderHipPosition).y;
      rider.position.y += MathUtils.lerp(standingHipY, seatedHipY, seatBlend) - blendedHipY;
    }
  }

  // Pasang listener sebelum bingkai pertama pemain menandakan dunia sedia.
  useLayoutEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        const { session, handoverPreview } = useDeliveryStore.getState();
        if (
          e.repeat ||
          !onFoot ||
          transition ||
          document.hidden ||
          isProfileOpen() ||
          useFuelStation.getState().station ||
          session.panelOpen ||
          session.handover ||
          handoverPreview
        )
          return;
      }
      keysDown.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearSprintInput);
    document.addEventListener("visibilitychange", clearSprintInput);
    return () => {
      clearSprintInput();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearSprintInput);
      document.removeEventListener("visibilitychange", clearSprintInput);
    };
  }, []);

  // E key interaction
  useLayoutEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore auto-repeat
      if (e.code !== "KeyE" || e.repeat) return;
      e.preventDefault();

      performInteract();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useFrame((_state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);

    // ── Sync player position to delivery system ───────────────
    useDeliveryStore.getState().setPlayerPosition({ x: pos.x, z: pos.z });

    if (transition) {
      const active = transition;
      const mounting = active.kind === "mounting";
      const duration = mounting ? MOTOR_TRANSITION_S.mount : MOTOR_TRANSITION_S.dismount;
      active.elapsed += dt;
      const approachTime = mounting ? active.approachTime : 0;
      const approaching = active.elapsed < approachTime;
      const progress = motorTransitionProgress(active.elapsed - approachTime, duration);
      if (mounting && approaching) {
        transitionPosition.lerpVectors(active.start, active.side, active.elapsed / approachTime);
      } else {
        transitionPosition.lerpVectors(mounting ? active.side : active.start, active.end, progress);
      }
      seatBlend = mounting ? progress : 1 - progress;
      const turn = motorTransitionProgress(active.elapsed, approachTime || duration / 2);
      transitionHeading = mounting ? viewYaw + angleDelta(motor.heading, viewYaw) * turn : motor.heading;
      lastThrottle = 0;
      footSpeed = approaching ? 2.5 : 0;
      groupRef.current.position.copy(transitionPosition);
      groupRef.current.rotation.set(0, transitionHeading, 0);
      groupRef.current.visible = approaching;
      if (parcelRef.current) parcelRef.current.visible = false;
      if (motorRef.current) {
        motorRef.current.position.set(motor.x, MOTOR_Y, motor.z);
        motorRef.current.rotation.set(0, motor.heading, 0);
        if (riderRef.current) {
          riderRef.current.visible = !approaching;
          const local = riderRef.current.position.copy(transitionPosition);
          motorRef.current.worldToLocal(local);
          local.y += riderOffset[1] * seatBlend;
          local.z += riderOffset[2] * seatBlend;
          riderRef.current.rotation.y = transitionHeading - motor.heading;
        }
      }
      if (progress === 1) {
        finishMotorTransition();
        groupRef.current.visible = onFoot;
        if (riderRef.current) riderRef.current.visible = !onFoot;
      }
      return;
    }
    if (riderRef.current) {
      riderRef.current.position.set(...riderOffset);
      riderRef.current.rotation.y = 0;
    }

    // ── Gather input from keyboard + touch ────────────────────
    let inputForward = 0;
    let inputRight = 0;

    // Panel profil terbuka: hentikan input dan pergerakan.
    if (isProfileOpen() || useFuelStation.getState().station) {
      keysDown.clear();
      clearSprintInput();
      touchInput.joystick.forward = 0;
      touchInput.joystick.right = 0;
      touchInput.joystick.active = false;
      touchInput.brake = false;
      vel = stopped;
      footSpeed = 0;
      motor.speed = 0;
      motorSteer = 0;
      motorLean = 0;
      lastThrottle = 0;
      groupRef.current.position.copy(pos);
      groupRef.current.visible = onFoot;
      if (riderRef.current) riderRef.current.visible = !onFoot;
      return;
    }

    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) inputForward += 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) inputForward -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) inputRight += 1;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) inputRight -= 1;

    // Touch overrides
    const ti = touchInput;
    if (ti.joystick.active) {
      inputForward = ti.joystick.forward;
      inputRight = ti.joystick.right;
    }

    // ── ON FOOT ───────────────────────────────────────────────
    if (onFoot) {
      const { session, handoverPreview } = useDeliveryStore.getState();
      const held = inHand(session).length;
      const paused = session.panelOpen || !!session.handover || !!handoverPreview || document.hidden;
      if (paused) clearSprintInput();
      const requested = keysDown.has("ShiftLeft") || keysDown.has("ShiftRight") || ti.sprint;
      const sprint = canSprint(stamina, requested, held > 0);

      // Arah relatif kepada kamera: D/joystick kanan = kanan skrin.
      const angle = moveHeading(viewYaw, inputForward, inputRight);
      let target = stopped;
      if (angle !== null) {
        const speed = footTargetSpeed(Math.hypot(inputForward, inputRight), sprint, held > 0);
        target = { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed };
        // Kamera menyusul perlahan hanya bila bergerak ke hadapan, supaya A/D bergerak ke sisi tanpa kamera berpusing.
        if (inputForward > 0.2) {
          const d = angleDelta(angle, viewYaw);
          viewYaw += Math.max(-1, Math.min(1, d)) * VIEW_FOLLOW * inputForward * dt;
        }
      }
      vel = stepFootVelocity(vel, target, dt);

      const solved = resolveCircle({ x: pos.x + vel.x * dt, z: pos.z + vel.z * dt }, PLAYER_RADIUS, COLLIDERS);
      if (dt > 0) {
        const actualSpeed = Math.hypot(solved.x - pos.x, solved.z - pos.z) / dt;
        footSpeed += (actualSpeed - footSpeed) * (1 - Math.exp(-dt / 0.1));
        if (!paused) {
          const running = sprint && Math.hypot(target.x, target.z) >= SPRINT_FROM && actualSpeed >= SPRINT_FROM;
          stamina = stepStamina(stamina, running ? "run" : "rest", dt);
        }
      }
      pos.set(solved.x, GROUND_Y, solved.z);

      groupRef.current.position.copy(pos);

      // Face movement
      if (angle !== null) {
        const curRot = groupRef.current.rotation.y;
        groupRef.current.rotation.y = curRot + angleDelta(angle, curRot) * (1 - Math.exp(-12 * dt));
      }
      groupRef.current.rotation.z = 0;

      // Semasa serah terima kurier menghadap penerima (rumah di −z dari pintu).
      if (session.handover || handoverPreview) {
        const cur = groupRef.current.rotation.y;
        groupRef.current.rotation.y = cur + angleDelta(Math.PI, cur) * Math.min(1, 8 * dt);
      }

      // Barang di tangan: 1–3 kotak bertindan, ≥ 4 dalam guni.
      const kind = carryKind(held);
      boxRefs.current.forEach((b, i) => {
        if (b) b.visible = (kind === "box" || kind === "stack") && i < held;
      });
      if (sackRef.current) sackRef.current.visible = kind === "sack";
      groupRef.current.visible = true;
      if (riderRef.current) riderRef.current.visible = false;

      // ── ON MOTOR ──────────────────────────────────────────────
    } else {
      lastThrottle = inputForward;
      const { settings, worldMinutes, vehicles, activeVehicleId } = useGameStateStore.getState();
      const vehicle = activeVehicleOf(vehicles, activeVehicleId);
      const model = modelOf(activeVehicleId);
      const next = stepMotor(
        { speed: motor.speed, heading: motor.heading, steer: motorSteer, lean: motorLean },
        { throttle: inputForward, steer: inputRight, handBrake: ti.brake },
        dt,
        isRaining(settings.rainMode, worldMinutes),
        vehicle &&
          model && {
            speedFactor:
              (model.topSpeed / MOTOR_PHYS.maxSpeed) *
              energySpeedFactor(model, consumeEnergy(model, vehicle.fuel, vehicleMetres), vehicle.specs.fuelCapacity),
            accelFactor: vehicle.specs.acceleration / SCOOTER_BASE_ACCEL,
          },
      );
      motor.speed = next.speed;
      motor.heading = next.heading;
      motorSteer = next.steer;
      motorLean = next.lean;

      // Move motor; the rider (and camera target) moves with it
      const { x: prevX, z: prevZ } = motor;
      motor.x += Math.sin(motor.heading) * motor.speed * dt;
      motor.z += Math.cos(motor.heading) * motor.speed * dt;
      const solved = resolveCircle(motor, MOTOR_RADIUS, COLLIDERS);
      if (solved.hit) {
        motor.x = solved.x;
        motor.z = solved.z;
        motor.speed *= 0.5; // hentaman: hilang separuh laju
      }
      const hitCar = resolveCircle(motor, MOTOR_RADIUS, liveTrafficRects());
      if (hitCar.hit) {
        motor.x = hitCar.x;
        motor.z = hitCar.z;
        const now = Date.now();
        if (Math.abs(motor.speed) > 4 && now - lastCrashNotice > 2500) {
          lastCrashNotice = now;
          useDeliveryStore.getState().notify("Hati-hati! Anda melanggar kenderaan", now);
        }
        motor.speed *= 0.2;
      }
      pos.set(motor.x, MOTOR_Y, motor.z);

      const metres = Math.hypot(motor.x - prevX, motor.z - prevZ);
      if (bicycle) {
        const { wheel, crank } = bicycleMotion.current;
        bicycleMotion.current = advanceBicycle(wheel, crank, Math.sign(motor.speed) * metres);
      } else if (vehicle && model && model.energy !== "manusia") {
        vehicleMetres += metres;
        const capacity = vehicle.specs.fuelCapacity;
        const remaining = consumeEnergy(model, vehicle.fuel, vehicleMetres);
        const crossed = (threshold: number) => vehicle.fuel >= threshold && remaining < threshold;
        if (
          vehicleMetres >= 50 ||
          crossed((capacity * lowEnergyPercent(model.energy)) / 100) ||
          crossed(capacity * STATION_GUIDANCE_FRACTION)
        ) {
          flushVehicleDistance();
        }
      }

      // Penunggang ialah anak kumpulan motor (condong bersama); kurier berjalan disorok.
      groupRef.current.visible = false;
      if (riderRef.current) riderRef.current.visible = true;
    }

    // ── Motor mesh: sibling of the player group, placed in world space ──
    if (motorRef.current) {
      motorRef.current.position.set(motor.x, MOTOR_Y, motor.z);
      motorRef.current.rotation.set(0, motor.heading, onFoot ? 0 : motorLean);
      setScooterRidden(!onFoot);
      const steering = motorRef.current.getObjectByName(bicycle ? "bicycle-steering" : "scooter-steering");
      if (bicycle) {
        const { wheel, crank } = bicycleMotion.current;
        for (const name of ["bicycle-rear-wheel", "bicycle-front-wheel", "bicycle-crank"]) {
          const part = motorRef.current.getObjectByName(name);
          if (part) part.rotation.x = name === "bicycle-crank" ? -crank : wheel;
        }
      }
      if (steering) steering.rotation.y = onFoot ? 0 : -motorSteer * RIDER_STEER_ANGLE;
    }
  }, PLAYER_FRAME_PRIORITY);

  return (
    <>
      <group ref={groupRef}>
        {/* ── Kurier berjalan kaki ── */}
        <group name="player">
          <Suspense fallback={null}>
            {/* biome-ignore format: Kontrak 008 menyemak pembukaan JSX secara literal. */}
            <CharacterGLB model="courier" pickClip={pickCourierClip} beforeAnimate={resetParcel} afterAnimate={poseParcel} />
          </Suspense>
          <group name="parcel-grip" ref={parcelRef} matrixAutoUpdate={false} visible={false}>
            {[0, 1, 2].map((i) => (
              <group
                key={i}
                position={[0, i * 0.27, 0]}
                visible={false}
                ref={(g) => {
                  boxRefs.current[i] = g;
                }}
              >
                <mesh>
                  <boxGeometry args={[0.42, 0.26, 0.32]} />
                  <meshStandardMaterial color="#c49a5e" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.131, 0]}>
                  <boxGeometry args={[0.43, 0.005, 0.07]} />
                  <meshStandardMaterial color="#d8c8a0" roughness={0.6} />
                </mesh>
              </group>
            ))}
            <group ref={sackRef} scale={[0.42 / 0.68, 0.5, 0.5]} visible={false}>
              <mesh scale={[1, 1.25, 0.85]}>
                <sphereGeometry args={[0.34, 10, 8]} />
                <meshStandardMaterial color="#c9b98a" roughness={1} />
              </mesh>
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.06, 0.12, 0.14, 8]} />
                <meshStandardMaterial color="#b3a272" roughness={1} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* ── Motor ── */}
      <group ref={motorRef} position={[MOTOR_START.x, MOTOR_Y, MOTOR_START.z]}>
        <group name="motor">
          {bicycle ? (
            <Bicycle />
          ) : (
            <>
              {/* Skuter penghantaran (Sketchfab, CC-BY-4.0) */}
              <Suspense fallback={null}>
                <ScooterGLB />
              </Suspense>
              {scooterLightsOn && <ScooterLights />}
              {/* Kotak penghantaran di rak belakang */}
              <mesh position={[0, BOX_Y, BOX_Z]} castShadow>
                <boxGeometry args={[0.5, 0.44, 0.46]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.55} />
              </mesh>
              <mesh position={[0, BOX_Y, BOX_Z - 0.235]}>
                <boxGeometry args={[0.38, 0.13, 0.01]} />
                <meshStandardMaterial color="#1d3a8a" />
              </mesh>
            </>
          )}
          {/* Penunggang (postur duduk), disorok bila berjalan kaki */}
          <group ref={riderRef} position={riderOffset} visible={false}>
            <Suspense fallback={null}>
              <CharacterGLB model="courier" pickClip={pickRiderClip} beforeAnimate={resetIK} afterAnimate={poseRider} />
            </Suspense>
          </group>
        </group>
      </group>
    </>
  );
}
