/** Pure motor/parking rules. PlayerController owns the mutable instance. */

export interface MotorState {
  x: number;
  z: number;
  heading: number;
  speed: number;
}

export interface Rect {
  /** Centre. */
  x: number;
  z: number;
  /** Half extents along world x / z. */
  halfX: number;
  halfZ: number;
}

export const MOUNT_DISTANCE = 3;
/** Below this speed (units/s) the rider may get off. */
export const DISMOUNT_MAX_SPEED = 1;
/** Rider steps off this far to the motor's right. */
const STEP_OFF = 1.5;

export function canDismount(speed: number): boolean {
  return Math.abs(speed) < DISMOUNT_MAX_SPEED;
}

export function distanceTo(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Capaian dari sisi badan kenderaan panjang: berdiri di tepi ekor lori tetap boleh naik. */
const BODY_REACH = 1.5;

export function canMount(
  player: { x: number; z: number },
  motor: MotorState,
  body?: { width: number; length: number },
): boolean {
  if (distanceTo(player, motor) <= MOUNT_DISTANCE) return true;
  if (!body) return false;
  const dx = player.x - motor.x;
  const dz = player.z - motor.z;
  const sin = Math.sin(motor.heading);
  const cos = Math.cos(motor.heading);
  const side = Math.max(0, Math.abs(dx * cos - dz * sin) - body.width / 2);
  const along = Math.max(0, Math.abs(dx * sin + dz * cos) - body.length / 2);
  return Math.hypot(side, along) <= BODY_REACH;
}

/** Where the rider stands after getting off: beside the motor, on its right. */
export function dismountPosition(motor: MotorState): { x: number; z: number } {
  // forward = (sin h, cos h); right = forward × up = (-cos h, sin h)
  return {
    x: motor.x - Math.cos(motor.heading) * STEP_OFF,
    z: motor.z + Math.sin(motor.heading) * STEP_OFF,
  };
}

export function isInRect(p: { x: number; z: number }, r: Rect): boolean {
  return Math.abs(p.x - r.x) <= r.halfX && Math.abs(p.z - r.z) <= r.halfZ;
}

export interface ParkingCheck {
  /** Destination whose box (or surroundings) the motor was left at, if any. */
  zoneId: string | null;
  proper: boolean;
}

export function fitsParkingBox(
  motor: { x: number; z: number; heading?: number },
  box: Rect,
  body?: { width: number; length: number },
): boolean {
  if (!body) return isInRect(motor, box);
  const heading = motor.heading ?? 0;
  const sin = Math.abs(Math.sin(heading));
  const cos = Math.abs(Math.cos(heading));
  return (
    Math.abs(motor.x - box.x) + (body.width * cos + body.length * sin) / 2 <= box.halfX &&
    Math.abs(motor.z - box.z) + (body.width * sin + body.length * cos) / 2 <= box.halfZ
  );
}

/** How close to a box still counts as "parked at that address" (for the warning). */
const NEAR_BOX = 12;

/**
 * Classify where the motor was left. Only parking near a destination matters;
 * anywhere else returns `{ zoneId: null, proper: true }`.
 */
export function checkParking(
  motor: Parameters<typeof fitsParkingBox>[0],
  boxes: readonly { zoneId: string; box: Rect }[],
  body?: Parameters<typeof fitsParkingBox>[2],
): ParkingCheck {
  for (const { zoneId, box } of boxes) {
    if (fitsParkingBox(motor, box, body)) return { zoneId, proper: true };
  }
  for (const { zoneId, box } of boxes) {
    if (distanceTo(motor, box) <= NEAR_BOX) return { zoneId, proper: false };
  }
  return { zoneId: null, proper: true };
}
