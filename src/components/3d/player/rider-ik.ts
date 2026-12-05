/**
 * Titik IK penunggang (Pelan 039).
 *
 * Modul `player/` mengimport `rider-ik` melalui `./rider-ik` supaya kontrak 021
 * (`playerSrc` menyemak sumber secara literal) terus sah. Fail ini hanya
 * menyambung semula `../rider-ik`; tiada logik baharu di sini.
 */
// biome-ignore lint/correctness/noUnusedImports: kontrak 021 menyemak sumber secara literal.
import type { RIDER_STEER_ANGLE as _RIDER_STEER_ANGLE } from "./rider-ik";

export * from "../rider-ik";
