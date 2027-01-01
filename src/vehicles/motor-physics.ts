/**
 * Fizik motor kapcai — data tulen, tiada React/three. Unit: meter, saat, radian.
 * Hadapan = (sin heading, cos heading); kanan skrin = heading berkurang.
 */

export const MOTOR_PHYS = {
  /** Laju maksimum ke hadapan (m/s). 25 m/s = 90 km/j. */
  maxSpeed: 25,
  /** Laju maksimum undur (m/s). */
  maxReverse: 4,
  /** Pecutan pada laju 0 (m/s²); berkurang secara kuadratik ke 0 pada laju maksimum. */
  accel: 11,
  /** Brek kaki (S semasa bergerak ke hadapan), m/s². */
  brake: 22,
  /** Brek tangan (butang BREK), m/s². */
  handBrake: 30,
  /** Pecutan undur, m/s². */
  reverseAccel: 3,
  /** Geseran luncur: tetap + bergantung laju (m/s²). */
  rollDrag: 1.2,
  airDrag: 0.012,
  /** Nyahpecutan apabila laju melebihi had semasa, contohnya minyak habis (m/s²). */
  limitDrag: 6,
  /** Kadar belok maksimum (rad/s) pada laju sederhana. */
  turnRate: 1.9,
  /** Laju (m/s) untuk kadar belok penuh; di bawahnya belok lebih perlahan. */
  turnFullAt: 5,
  /** Bahagian kadar belok yang hilang pada laju maksimum (stabil di laju tinggi). */
  turnHighSpeedLoss: 0.5,
  /** Kadar stereng papan kekunci mencapai sasaran (1/s). */
  steerResponse: 13,
  /** Condongan maksimum (rad) dan kelajuannya mengikut (1/s). */
  maxLean: 0.42,
  leanResponse: 8,
} as const;

export type MotorPhysState = { speed: number; heading: number; steer: number; lean: number };
export type MotorInput = {
  /** −1 … 1: W = 1 (pecut), S = −1 (brek, kemudian undur). */
  throttle: number;
  /** −1 … 1: D/kanan = 1. */
  steer: number;
  /** Butang BREK. */
  handBrake: boolean;
};

/**
 * Casis kenderaan (Pelan 041, van: 042). `"motor"` ialah fizik asal (kontrak 009:
 * output mesti sama tepat). `"kereta"`: tanpa condong, belok lebih lebar
 * (0.7 × kadar motor) dan undur lebih laju (6 m/s). `"van"`: seperti kereta
 * tetapi belok lebih lebar lagi (0.55 × kadar motor) — van lebih memberat.
 */
export type Chassis = "motor" | "kereta" | "van" | "lori";

/** Pelarasan casis kereta; semua nilai motor ialah 1 / 0 seperti asal. */
const CAR_CHASSIS = { turnScale: 0.7, maxReverse: 6, lean: 0 } as const;

/** Pelarasan casis van (Pelan 042): belok lebih lebar daripada kereta. */
const VAN_CHASSIS = { turnScale: 0.55, maxReverse: 6, lean: 0 } as const;

const LORI_CHASSIS = { turnScale: 0.4, maxReverse: 5 } as const;

const approach = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

const casisKereta = (c: Chassis) => (c === "lori" ? LORI_CHASSIS : c === "van" ? VAN_CHASSIS : CAR_CHASSIS);

/** Kadar belok (rad/s) dengan stereng penuh pada laju ini. */
export function kadarBelok(speed: number, chassis: Chassis = "motor"): number {
  const P = MOTOR_PHYS;
  const abs = Math.abs(speed);
  return (
    P.turnRate *
    (chassis === "motor" ? 1 : casisKereta(chassis).turnScale) *
    Math.min(abs / P.turnFullAt, 1) *
    (1 - P.turnHighSpeedLoss * Math.min(abs / P.maxSpeed, 1))
  );
}

/** Satu langkah fizik. Tidak mengubah `s`; memulangkan keadaan baharu. */
export function stepMotor(
  s: MotorPhysState,
  input: MotorInput,
  dt: number,
  raining = false,
  {
    speedFactor = 1,
    accelFactor = 1,
    chassis = "motor",
  }: { speedFactor?: number; accelFactor?: number; chassis?: Chassis } = {},
): MotorPhysState {
  const P = MOTOR_PHYS;
  const car = chassis !== "motor";
  const chassisCfg = casisKereta(chassis);
  const maxReverse = car ? chassisCfg.maxReverse : P.maxReverse;
  const maxSpeed = P.maxSpeed * speedFactor;
  const accelerationScale = speedFactor * accelFactor;
  const brakeFactor = (raining ? 0.8 : 1) * (chassis === "lori" ? 0.75 : 1);
  let speed = s.speed;

  // ── Laju ──
  if (input.handBrake) {
    speed = towardZero(speed, P.handBrake * brakeFactor * dt);
  } else if (input.throttle > 0.15) {
    if (speed < 0) speed = towardZero(speed, P.brake * brakeFactor * dt);
    else speed += P.accel * accelerationScale * input.throttle * (1 - (Math.min(speed, maxSpeed) / maxSpeed) ** 2) * dt;
  } else if (input.throttle < -0.15) {
    if (speed > 0.3) speed = towardZero(speed, P.brake * brakeFactor * -input.throttle * dt);
    else speed -= P.reverseAccel * accelerationScale * -input.throttle * dt;
  } else {
    speed = towardZero(speed, (P.rollDrag + P.airDrag * speed * speed) * dt);
  }
  // Had yang jatuh mendadak (tangki kosong) memperlahankan kenderaan beransur-ansur, bukan dalam satu langkah.
  const had = s.speed > maxSpeed ? Math.max(maxSpeed, s.speed - P.limitDrag * dt) : maxSpeed;
  speed = Math.max(-maxReverse * speedFactor, Math.min(had, speed));

  // ── Stereng: ditapis supaya papan kekunci (0/1) terasa seperti memusing hendal ──
  const steer = approach(s.steer, Math.max(-1, Math.min(1, input.steer)), P.steerResponse, dt);

  // ── Belok: perlahan pada laju rendah, stabil pada laju tinggi; undur membalikkan arah ──
  const abs = Math.abs(speed);
  const turn = kadarBelok(speed, chassis);
  const heading = s.heading - steer * Math.sign(speed) * turn * (raining ? 0.85 : 1) * dt;

  // ── Condong ke arah belokan, lebih banyak bila laju; kereta tidak condong ──
  const leanTarget = car || speed <= 0.5 ? 0 : steer * P.maxLean * Math.min(abs / (P.maxSpeed * 0.6), 1);
  const lean = car ? 0 : approach(s.lean, leanTarget, P.leanResponse, dt);

  return { speed, heading, steer, lean };
}

function towardZero(v: number, amount: number): number {
  if (v > 0) return Math.max(0, v - amount);
  if (v < 0) return Math.min(0, v + amount);
  return 0;
}

/** Laju untuk paparan HUD (km/j). */
export function speedKmh(speed: number): number {
  return Math.round(Math.abs(speed) * 3.6);
}

/** FOV kamera mengikut laju: 60° diam, sehingga 72° pada laju maksimum. */
export function speedFov(speed: number): number {
  return 60 + 12 * Math.min(Math.abs(speed) / MOTOR_PHYS.maxSpeed, 1);
}
