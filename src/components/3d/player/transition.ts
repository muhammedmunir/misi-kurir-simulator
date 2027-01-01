import { masalahKenderaan } from "@/bengkel/bantuan";
import { simpanGaya } from "@/gaya/gaya";
import { PARKING_BOXES } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { carBody, carExitPosition, carExitPositionLeft } from "@/vehicles/car";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { canDismount, checkParking, dismountPosition } from "@/vehicles/motor-state";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { Vector3 } from "three";
import { trafficCarSize } from "../car-models";
import { cabin } from "../driving";
import { MOTOR_TRANSITION_S, boarding, motorTransitionProgress } from "../motor-transition";
import { playerCarFit } from "../player-car-fit";
import { PLAYER_RADIUS, angleDelta, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { GROUND_Y, MOTOR_Y } from "./constants";
/**
 * Naik dan turun motor (Pelan 039).
 *
 * Semasa peralihan, kamera bergerak dari kedudukan lama ke tempat duduk (atau
 * sebaliknya) dan pose penunggang dicampurkan dengan pose berjalan. Modul ini
 * memiliki `transition`, `seatBlend` dan `transitionHeading` dalam keadaan
 * pemain, serta `toggleMotor` sebagai satu-satunya tempat naik/turun berlaku.
 */
import { dekatKenderaan } from "./dekat-kenderaan";
import { clearSprintInput } from "./input";
import { playerMutable, stopped } from "./state";
import { flushVehicleDistance } from "./vehicle";

/** Kadar menyusul ke sisi kenderaan semasa naik (m/s): berjalan jika dekat, berlari anak jika perlu mengelilingi badan. */
const APPROACH_SPEED = 1.46;
const JOG_SPEED = { motor: 2.5, car: 3.4 };
const JOG_FROM = 1.8;
/** Kenderaan yang terbaring diangkat dahulu dari sisinya sebelum dinaiki (s). */
const ANGKAT_S = 1.05;
const DOCK_BOXES = INDUSTRIAL_ZONES.flatMap(({ id, parking }) => (parking ? [{ zoneId: id, box: parking }] : []));

/** Kenderaan aktif ialah kereta atau van (Pelan 041/042): pintu pemandu kanan, badan lebih lebar. */
function isCar(): boolean {
  return isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
}

/** Badan kenderaan aktif untuk kedudukan keluar (van lebih lebar → pintu lebih jauh). */
function activeBody() {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  return kind === "van" || kind === "lori" ? carBody(kind) : undefined;
}

/** Tempat berdiri di luar pintu kereta, van atau lori. */
function atDoor(point: { x: number; z: number }) {
  const { heading } = playerMutable.motor;
  const { model } = playerCarFit(useGameStateStore.getState().activeVehicleId);
  const { seatZ, edge } = cabin(model);
  // Tunggu di belakang sapuan pintu, dalam jarak interaksi termasuk bagi lori.
  const offset = seatZ - 0.68;
  const { x, z } = playerMutable.motor;
  const side = Math.sign((point.x - x) * Math.cos(heading) - (point.z - z) * Math.sin(heading));
  const stance = { x: x + side * (edge + 0.37) * Math.cos(heading), z: z - side * (edge + 0.37) * Math.sin(heading) };
  return { x: stance.x + Math.sin(heading) * offset, z: stance.z + Math.cos(heading) * offset };
}

/** Di sisi pelana basikal atau motosikal: 1 = kiri (tepi jalan, belah tongkat), -1 = kanan. */
function besideSaddle(side: 1 | -1) {
  const m = playerMutable.motor;
  const step = dismountPosition(m);
  return { x: m.x - side * (step.x - m.x) * 0.26, z: m.z - side * (step.z - m.z) * 0.26 };
}

/** Naik atau turun kenderaan; tidak melakukan apa-apa apabila belum boleh. */
export function toggleMotor(): void {
  const s = playerMutable;
  const car = isCar();
  if (s.onFoot) {
    if (!dekatKenderaan()) return;
    useCharging.setState({ ditolak: null });
    const start = s.pos.clone();
    const { x, z, heading } = s.motor;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const lateral = (start.x - x) * cos - (start.z - z) * sin;
    const along = (start.x - x) * sin + (start.z - z) * cos;
    const size = car
      ? trafficCarSize(playerCarFit(useGameStateStore.getState().activeVehicleId).model)
      : { w: 0.51, d: 2 };
    // Kereta hanya mempunyai pintu pemandu di kanan. Pelana dinaiki dari belah yang paling dekat.
    let belah: 1 | -1 = car || lateral < 0 ? -1 : 1;
    let beside = resolveCircle(
      car ? atDoor(carExitPosition(s.motor, activeBody())) : besideSaddle(belah),
      PLAYER_RADIUS,
      COLLIDERS,
    );
    // Pintu pemandu rapat ke dinding: masuk dari kiri, seperti semasa keluar.
    if (car && beside.hit) {
      const kiri = resolveCircle(atDoor(carExitPositionLeft(s.motor, activeBody())), PLAYER_RADIUS, COLLIDERS);
      if (!kiri.hit) [belah, beside] = [1, kiri];
    }
    const side = new Vector3(beside.x, GROUND_Y, beside.z);
    const route = [start];
    // Jika pemain datang dari sebelah bertentangan atau dari hujung, kelilingi badan dahulu.
    if (lateral * belah < size.w / 2 + 0.1) {
      const width = size.w / 2 + 0.33;
      const end = Math.sign(along || 1) * (size.d / 2 + 0.38);
      const corner = (offset: number) =>
        new Vector3(x + cos * offset + sin * end, GROUND_Y, z - sin * offset + cos * end);
      if (car && lateral * belah < 0 && Math.abs(along) < Math.abs(end)) route.push(corner(-belah * width));
      if (car || Math.abs(along) > size.d / 2) route.push(corner(belah * width));
    }
    route.push(side);
    const metres = route.slice(1).reduce((sum, q, i) => sum + q.distanceTo(route[i]), 0);
    const approachSpeed = metres > JOG_FROM ? JOG_SPEED[car ? "car" : "motor"] : APPROACH_SPEED;
    s.onFoot = false;
    clearSprintInput();
    s.motor.speed = 0;
    s.pos.set(s.motor.x, MOTOR_Y, s.motor.z);
    s.transition = {
      kind: "mounting",
      duration: car ? MOTOR_TRANSITION_S.cabin : MOTOR_TRANSITION_S.mount,
      elapsed: 0,
      start,
      side,
      end: s.pos.clone(),
      approachTime: metres / approachSpeed + (s.rebah ? ANGKAT_S : 0),
      angkat: s.rebah ? ANGKAT_S : 0,
      approachSpeed,
      route,
    };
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
  simpanGaya();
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
    s.transition = {
      kind: "dismounting",
      duration: car ? MOTOR_TRANSITION_S.cabin : MOTOR_TRANSITION_S.dismount,
      elapsed: 0,
      start,
      end: s.pos.clone(),
    };
    s.transitionPosition.copy(start);
    s.transitionHeading = s.motor.heading;
    s.seatBlend = 1;
    return;
  }
  s.onFoot = true;
  s.motor.speed = 0;
  const [kiri, kanan] = ([1, -1] as const).map((belah) => {
    const step = besideSaddle(belah);
    const safe = resolveCircle(step, PLAYER_RADIUS, COLLIDERS);
    return { ...safe, tolak: Math.hypot(safe.x - step.x, safe.z - step.z) };
  });
  const safe = kiri.tolak > 1e-3 && kanan.tolak < kiri.tolak ? kanan : kiri;
  s.pos.set(safe.x, GROUND_Y, safe.z);
  s.vel = stopped;
  s.footSpeed = 0;
  s.viewYaw = s.motor.heading;
  s.transition = {
    kind: "dismounting",
    duration: car ? MOTOR_TRANSITION_S.cabin : MOTOR_TRANSITION_S.dismount,
    elapsed: 0,
    start,
    end: s.pos.clone(),
  };
  s.transitionPosition.copy(start);
  s.transitionHeading = s.motor.heading;
  s.seatBlend = 1;
}

/** Tamatkan peralihan yang sedang berjalan; rekod parkir bila turun. */
export function finishMotorTransition(): void {
  const active = playerMutable.transition;
  if (!active) return;
  playerMutable.transition = null;
  // Kenderaan yang mati berhenti di mana-mana; itu bukan kesalahan parkir.
  if (active.kind === "dismounting" && !masalahKenderaan()) {
    const truck = modelOf(useGameStateStore.getState().activeVehicleId)?.kind === "lori";
    // Badan penuh lori mesti muat di dok kilang; petak bandar lebih pendek daripada lori, jadi pusatnya sahaja dikira.
    const dok = truck ? checkParking(playerMutable.motor, DOCK_BOXES, carBody("lori")) : null;
    const parking = dok?.zoneId ? dok : checkParking(playerMutable.motor, PARKING_BOXES);
    useDeliveryStore.getState().recordParking(parking, Date.now());
  }
}

/** Kemajuan mengangkat kenderaan yang terbaring: 0 semasa kurier masih berjalan, 1 apabila tegak. */
export function kemajuanAngkat(): number {
  const t = playerMutable.transition;
  if (t?.kind !== "mounting" || !t.angkat) return t?.kind === "mounting" ? 1 : 0;
  const k = (t.elapsed - (t.approachTime - t.angkat)) / (t.angkat * 0.9);
  return Math.min(1, Math.max(0, k));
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
  const duration = active.duration ?? MOTOR_TRANSITION_S[mounting ? "mount" : "dismount"];
  active.elapsed += dt;
  const approachTime = mounting ? active.approachTime : 0;
  const approaching = active.elapsed < approachTime;
  const approachSpeed = (mounting && active.approachSpeed) || APPROACH_SPEED;
  const progress = motorTransitionProgress(active.elapsed - approachTime, duration);
  if (mounting && approaching) {
    const route = active.route ?? [active.start, active.side];
    let metres = active.elapsed * approachSpeed;
    let i = 1;
    while (i < route.length - 1 && metres >= route[i - 1].distanceTo(route[i])) {
      metres -= route[i - 1].distanceTo(route[i]);
      i++;
    }
    const travel = s.transitionPosition.subVectors(route[i], route[i - 1]);
    let heading = Math.atan2(travel.x, travel.z);
    // Kurier menghadap kenderaan semasa mengangkatnya.
    if (active.angkat) {
      const pusing = motorTransitionProgress(active.elapsed - approachTime + active.angkat + 0.2, 0.24);
      heading += angleDelta(Math.atan2(s.motor.x - active.side.x, s.motor.z - active.side.z), heading) * pusing;
    }
    s.transitionHeading =
      heading +
      angleDelta(s.motor.heading, heading) * motorTransitionProgress(active.elapsed - approachTime + 0.24, 0.24);
    travel.setLength(Math.min(metres, travel.length())).add(route[i - 1]);
    s.seatBlend = 0;
  } else {
    const outside = mounting ? active.side : active.end;
    const inside = mounting ? active.end : active.start;
    const { heading } = s.motor;
    const beat = boarding(active, duration === MOTOR_TRANSITION_S.cabin);
    // Kamera mengikuti tolakan kaki dan pusingan di ambang, bebas daripada campuran klip.
    const push = beat.push;
    s.transitionPosition
      .copy(outside)
      .multiplyScalar(1 - push)
      .addScaledVector(inside, push);
    s.transitionPosition.x += Math.sin(heading) * beat.advance;
    s.transitionPosition.z += Math.cos(heading) * beat.advance;
    s.transitionHeading = heading;
    s.seatBlend = mounting ? progress : 1 - progress;
  }
  s.lastThrottle = 0;
  s.footSpeed = approaching && !(mounting && active.angkat && kemajuanAngkat() > 0) ? approachSpeed : 0;
  return { approaching, progress };
}
