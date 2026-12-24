/**
 * Pemalar geometri pemain (Pelan 039).
 *
 * Setiap modul dalam `player/` berkongsi ukuran yang sama.
 */

/** Kedudukan motor apabila permainan baru bermula. */
export const MOTOR_START = { x: 2, z: 2 };

export { VEHICLE_ROOT_Y as MOTOR_Y } from "../scooter-layout";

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

/**
 * Penurunan paras duduk untuk watak Mini (Pelan 041b C).
 *
 * Kadar GLB asal Kenney menjadikan kaki Mini lebih pendek daripada rig lain;
 * tanpa penurunan ini jarak pinggul ke picak skuter melebihi jangkauan IK.
 * Jangkauan kaki diukur 0.318 m pada skala 1.45 m (Pelan 041d,
 * tools/measure-mini-leg-reach.mjs). Penurunan 0.36 m membawa paras duduk ke
 * ~0.50 m supaya kaki (~89–98% jangkauan) sampai ke picak tanpa mengubah
 * `riderTargets`.
 */
export const MINI_SEAT_DROP = 0.36;

/** Kecepatan kamera mengikuti pemain (konstanta pelinciran eksponen). */
export const VIEW_FOLLOW = 3.4;

/** Berlari ke sisi: kamera menyusul perlahan supaya jalan di hadapan kekal kelihatan. */
export const VIEW_FOLLOW_SISI = 0.2;

/** Keutamaan `useFrame` pemain: mesti sebelum kamera (keutamaan 0). */
export const PLAYER_FRAME_PRIORITY = -1;
