import type { MotorState } from "@/vehicles/motor-state";
import { Vector3 } from "three";
import type { Stamina } from "../stamina";
/**
 * Keadaan boleh ubah pemain (Pelan 039).
 *
 * Satu objek, bukan `let` yang dieksport dan bukan stor React/zustand: setiap
 * modul dalam `player/` membaca dan menulis medan yang sama tanpa menambah
 * render. Fail ini adalah daun — ia tidak mengimport stor atau komponen.
 */
import { MOTOR_START, MOTOR_Y } from "./constants";

export type MotorTransition = { duration?: number } & (
  | {
      kind: "mounting";
      elapsed: number;
      start: Vector3;
      side: Vector3;
      end: Vector3;
      approachTime: number;
      approachSpeed?: number;
      /** Masa (s) pada hujung pendekatan untuk mengangkat kenderaan yang terbaring; 0 jika sudah tegak. */
      angkat?: number;
      route?: Vector3[];
    }
  | { kind: "dismounting"; elapsed: number; start: Vector3; end: Vector3 }
);

interface PlayerMutable {
  /** Kedudukan pemain: kaki pada GROUND_Y, motor pada MOTOR_Y. */
  pos: Vector3;
  /** Halaju kaki semasa; titik henti dikongsi supaya rujukan tidak berubah. */
  vel: { x: number; z: number };
  onFoot: boolean;
  /** Arah pandangan kamera semasa berjalan kaki (rad). */
  viewYaw: number;
  /** Stereng ditapis dan condongan motor (rad); lihat `stepMotor`. */
  motorSteer: number;
  motorLean: number;
  /** Jarak kenderaan sejak notis tenaga terakhir (m). */
  vehicleMetres: number;
  /** Input pendikit terakhir (-1..1), untuk bunyi enjin. */
  lastThrottle: number;
  /** Laju berjalan kaki semasa (m/s), untuk animasi. */
  footSpeed: number;
  miniPickupStarted: number;
  stamina: Stamina;
  /** The motor stays wherever it was left. */
  motor: MotorState;
  transition: MotorTransition | null;
  /** Penunggang tercampak dan bangun semula; `sisi` + ialah kiri kenderaan. */
  jatuh: { t: number; sisi: 1 | -1; dari: Vector3; ke: Vector3 } | null;
  /** Gegaran kenderaan selepas hentaman. */
  goyang: { t: number; kuat: number; sisi: 1 | -1 } | null;
  /** Kenderaan beroda dua terbaring 0–1, bertanda mengikut sisi. */
  rebah: number;
  /** Kenderaan beroda dua didorong; `sisi` ialah belah kurier berdiri, `masuk` 0–1 langkah ke tempat itu. */
  tolak: { sisi: 1 | -1; masuk: number; masa: number; dari: Vector3 } | null;
  /** Kenderaan mati di jalan: panel bantuan dibuka sebaik kurier turun. */
  mintaBantuan: boolean;
  /** Kedudukan kamera semasa peralihan naik/turun. */
  transitionPosition: Vector3;
  /** 0 = pose berjalan kaki, 1 = pose duduk. */
  seatBlend: number;
  /** Sudut roda dan engkol basikal semasa (rad); 0 jika kenderaan bukan basikal. */
  bicycleWheel: number;
  bicycleCrank: number;
  /** Arah pandangan kamera semasa peralihan. */
  transitionHeading: number;
}

export const stopped = { x: 0, z: 0 };

/** Nilai awal stamina: 100, tidak letih. */
export const FULL_STAMINA: Stamina = { value: 100, exhausted: false };

export const playerMutable: PlayerMutable = {
  pos: new Vector3(0, MOTOR_Y, 0),
  vel: stopped,
  onFoot: true,
  viewYaw: 0,
  motorSteer: 0,
  motorLean: 0,
  vehicleMetres: 0,
  lastThrottle: 0,
  footSpeed: 0,
  miniPickupStarted: Number.NEGATIVE_INFINITY,
  stamina: FULL_STAMINA,
  motor: { x: MOTOR_START.x, z: MOTOR_START.z, heading: 0, speed: 0 },
  transition: null,
  jatuh: null,
  goyang: null,
  rebah: 0,
  tolak: null,
  mintaBantuan: false,
  transitionPosition: new Vector3(),
  seatBlend: 0,
  transitionHeading: 0,
  bicycleWheel: 0,
  bicycleCrank: 0,
};
