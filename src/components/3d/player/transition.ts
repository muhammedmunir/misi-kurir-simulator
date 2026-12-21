/**
 * Naik dan turun motor (Pelan 039).
 *
 * Semasa peralihan, kamera bergerak dari kedudukan lama ke tempat duduk (atau
 * sebaliknya) dan pose penunggang dicampurkan dengan pose berjalan. Modul ini
 * memiliki `transition`, `seatBlend` dan `transitionHeading` dalam keadaan
 * pemain, serta `toggleMotor` sebagai satu-satunya tempat naik/turun berlaku.
 */
import { PARKING_BOXES } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { carBody, carExitPosition, carExitPositionLeft } from "@/vehicles/car";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { canDismount, canMount, checkParking, dismountPosition } from "@/vehicles/motor-state";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { Vector3 } from "three";
import { cabin } from "../driving";
import { MOTOR_TRANSITION_S, motorTransitionProgress } from "../motor-transition";
import { playerCarFit } from "../player-car-fit";
import { PLAYER_RADIUS, angleDelta, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { GROUND_Y, MOTOR_Y } from "./constants";
import { clearSprintInput } from "./input";
import { playerMutable, stopped } from "./state";
import { flushVehicleDistance } from "./vehicle";

/** Kadar kamera menyusul ke sisi motor semasa naik (m/s). */
const APPROACH_SPEED = 2.5;
const TRUCK_PARKING_BOXES = [
  ...PARKING_BOXES,
  ...INDUSTRIAL_ZONES.flatMap(({ id, parking }) => (parking ? [{ zoneId: id, box: parking }] : [])),
];

/** Kenderaan aktif ialah kereta atau van (Pelan 041/042): pintu pemandu kanan, badan lebih lebar. */
function isCar(): boolean {
  return isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
}

/** Badan kenderaan aktif untuk kedudukan keluar (van lebih lebar → pintu lebih jauh). */
function activeBody() {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  return kind === "van" || kind === "lori" ? carBody(kind) : undefined;
}

/** Titik sisi untuk naik/terturun: kereta/van guna pintu kanan, motor guna sebelah kanan biasa. */
function atDoor(point: { x: number; z: number }) {
  const { heading } = playerMutable.motor;
  const { model } = playerCarFit(useGameStateStore.getState().activeVehicleId);
  const { seatZ } = cabin(model);
  // Keep the exit within reach of the interaction sphere, including the lorry.
  const offset = Math.min(seatZ, 1.95);
  return { x: point.x + Math.sin(heading) * offset, z: point.z + Math.cos(heading) * offset };
}

function sidePoint(): { x: number; z: number } {
  const motor = playerMutable.motor;
  return isCar() ? atDoor(carExitPosition(motor, activeBody())) : dismountPosition(motor);
}

/** Naik atau turun kenderaan; tidak melakukan apa-apa apabila belum boleh. */
export function toggleMotor(): void {
  const s = playerMutable;
  const car = isCar();
  if (s.onFoot) {
    if (!canMount(s.pos, s.motor)) return;
    const beside = resolveCircle(sidePoint(), PLAYER_RADIUS, COLLIDERS);
    const side = new Vector3(beside.x, GROUND_Y, beside.z);
    const start = s.pos.clone();
    const approachTime = start.distanceTo(side) / APPROACH_SPEED;
    s.onFoot = false;
    clearSprintInput();
    s.motor.speed = 0;
    s.pos.set(s.motor.x, MOTOR_Y, s.motor.z);
    s.transition = { kind: "mounting", elapsed: 0, start, side, end: s.pos.clone(), approachTime };
    s.transitionPosition.copy(start);
    s.transitionHeading = s.viewYaw;
    s.seatBlend = 0;
    return;
  }
  if (!canDismount(s.motor.speed)) {
    useDeliveryStore
      .getState()
      .notify(car ? "Berhenti dulu sebelum keluar kereta" : "Berhenti dulu sebelum turun motor", Date.now());
    return;
  }
  flushVehicleDistance();
  const start = s.pos.clone();
  // Kereta: cuba pintu kanan, jika terhalang cuba kiri, jika kedua-dua terhalang tolak keluar.
  if (car) {
    const body = activeBody();
    const right = atDoor(carExitPosition(s.motor, body));
    const rightSafe = resolveCircle(right, PLAYER_RADIUS, COLLIDERS);
    const rightBlocked = Math.hypot(rightSafe.x - right.x, rightSafe.z - right.z) > 1e-3;
    let exit = rightSafe;
    if (rightBlocked) {
      const left = atDoor(carExitPositionLeft(s.motor, body));
      const leftSafe = resolveCircle(left, PLAYER_RADIUS, COLLIDERS);
      const leftBlocked = Math.hypot(leftSafe.x - left.x, leftSafe.z - left.z) > 1e-3;
      if (leftBlocked) {
        useDeliveryStore.getState().notify("Tiada ruang untuk keluar", Date.now());
        return;
      }
      exit = leftSafe;
    }
    s.onFoot = true;
    s.motor.speed = 0;
    s.pos.set(exit.x, GROUND_Y, exit.z);
    s.vel = stopped;
    s.footSpeed = 0;
    s.viewYaw = s.motor.heading;
    s.transition = { kind: "dismounting", elapsed: 0, start, end: s.pos.clone() };
    s.transitionPosition.copy(start);
    s.transitionHeading = s.motor.heading;
    s.seatBlend = 1;
    return;
  }
  s.onFoot = true;
  s.motor.speed = 0;
  const step = dismountPosition(s.motor);
  const safe = resolveCircle(step, PLAYER_RADIUS, COLLIDERS);
  s.pos.set(safe.x, GROUND_Y, safe.z);
  s.vel = stopped;
  s.footSpeed = 0;
  s.viewYaw = s.motor.heading;
  s.transition = { kind: "dismounting", elapsed: 0, start, end: s.pos.clone() };
  s.transitionPosition.copy(start);
  s.transitionHeading = s.motor.heading;
  s.seatBlend = 1;
}

/** Tamatkan peralihan yang sedang berjalan; rekod parkir bila turun. */
export function finishMotorTransition(): void {
  const active = playerMutable.transition;
  if (!active) return;
  playerMutable.transition = null;
  if (active.kind === "dismounting") {
    const truck = modelOf(useGameStateStore.getState().activeVehicleId)?.kind === "lori";
    const parking = truck
      ? checkParking(playerMutable.motor, TRUCK_PARKING_BOXES, carBody("lori"))
      : checkParking(playerMutable.motor, PARKING_BOXES);
    useDeliveryStore.getState().recordParking(parking, Date.now());
  }
}

/** Hasil satu langkah peralihan; jenis ini tidak dieksport kerana hanya digunakan di sini. */
type TransitionFrame = {
  /** Kamera sedang menyusul ke sisi motor, belum sampai ke tempat duduk. */
  approaching: boolean;
  /** Permalihan 0..1; 1 ertikan peralihan selesai. */
  progress: number;
};

/**
 * Satu langkah peralihan naik/turun. Kedudukan kamera, pose duduk dan arah
 * pandangan dikemas kini di sini; pemanggil hanya menyalin ke mesh.
 */
export function stepTransition(dt: number): TransitionFrame {
  const s = playerMutable;
  const active = s.transition;
  if (!active) return { approaching: false, progress: 1 };
  const mounting = active.kind === "mounting";
  const duration = mounting ? MOTOR_TRANSITION_S.mount : MOTOR_TRANSITION_S.dismount;
  active.elapsed += dt;
  const approachTime = mounting ? active.approachTime : 0;
  const approaching = active.elapsed < approachTime;
  const progress = motorTransitionProgress(active.elapsed - approachTime, duration);
  if (mounting && approaching) {
    s.transitionPosition.lerpVectors(active.start, active.side, active.elapsed / approachTime);
  } else {
    s.transitionPosition.lerpVectors(mounting ? active.side : active.start, active.end, progress);
  }
  s.seatBlend = mounting ? progress : 1 - progress;
  // Rendahkan badan dahulu sebelum melintasi ambang pintu.
  if (!approaching) {
    const phase = mounting ? (active.elapsed - approachTime) / duration : 1 - active.elapsed / duration;
    const outside = mounting ? active.side : active.end;
    const inside = mounting ? active.end : active.start;
    if (isCar()) {
      // Tunduk di luar sebelum melintas. Pintu terbuka penuh ketika badan melintasi ambang.
      s.seatBlend = motorTransitionProgress(phase - 0.09, 0.79);
      s.transitionPosition.lerpVectors(outside, inside, s.seatBlend);
    } else {
      s.transitionPosition.lerpVectors(outside, inside, s.seatBlend);
    }
  }
  const turn = motorTransitionProgress(active.elapsed, approachTime || duration / 2);
  s.transitionHeading = mounting ? s.viewYaw + angleDelta(s.motor.heading, s.viewYaw) * turn : s.motor.heading;
  s.lastThrottle = 0;
  s.footSpeed = approaching ? APPROACH_SPEED : 0;
  return { approaching, progress };
}
