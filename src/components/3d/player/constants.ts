/**
 * Pemalar geometri pemain (Pelan 039).
 *
 * Semua nilai ini hanya angka; tiada keadaan dan tiada import lain, supaya
 * setiap modul dalam `player/` boleh berkongsi ukuran yang sama.
 */

/** Kedudukan motor apabila permainan baru bermula. */
export const MOTOR_START = { x: 2, z: 2 };

/** Tinggi y badan motor semasa tunggang. */
export const MOTOR_Y = 0.05;

/** Tinggi y kaki semasa berjalan. */
export const GROUND_Y = 0;

/** Paras duduk: tempat punggung bertemu pelana. */
export const SEAT_TOP = 0.86;

/** Paras kotak parsel di belakang motor. */
export const BOX_Y = 1.13;

/** Jarak kotak parsel dari pusat motor (paksi-z, negatif = belakang). */
export const BOX_Z = -0.62;

/** Anjakan offset penunggang relatif ke model kurier semasa duduk. */
export const RIDER_OFFSET: [number, number, number] = [0, SEAT_TOP - 0.54, -0.04];

/** Anjakan offset penunggang untuk watak Quaternius (rig lebih tinggi). */
export const QUATERNIUS_RIDER_OFFSET: [number, number, number] = [0, 0.29, 0.155];

/** Kecepatan kamera mengikuti pemain (konstanta pelinciran eksponen). */
export const VIEW_FOLLOW = 2.5;

/** Keutamaan `useFrame` pemain: mesti sebelum kamera (keutamaan 0). */
export const PLAYER_FRAME_PRIORITY = -1;
