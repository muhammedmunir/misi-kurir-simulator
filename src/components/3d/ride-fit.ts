import { Quaternion, Vector3 } from "three";
import type { BicycleSet } from "./bicycle-motion";
import type { PanelMeter } from "./dail";
import type { Cabin } from "./driving";
/**
 * Ukuran tunggangan bagi model kenderaan yang sedang dilukis.
 *
 * `null` bermaksud model asas, jadi pose menggunakan pemalar asal. Kedudukan turun, pelanggar dan
 * kelajuan tidak pernah membaca nilai ini.
 */
import type { JenisTopi } from "./jenis-topi";
import { RIDER_STEER_ANGLE } from "./rider-ik";

export interface RideFit {
  seat?: { y: number; z: number };
  grip?: { x: number; y: number; z: number };
  /** Paksi kemudi condong: titik bawah dan titik atas. */
  axis?: { y: number; z: number; ya: number; za: number };
  peg?: { x: number; y: number; z: number };
  /** Condongan badan tambahan ke hadapan (rad). */
  lean?: number;
  /** Lantai rata: kaki melintas di antara pelana dan perisai. */
  stepThrough?: boolean;
  /** Topi keledar yang sesuai; tanpa nilai, topi muka penuh. */
  topi?: JenisTopi;
  /** Titik tertinggi buku lali semasa kaki melangkah naik. */
  lintas?: { y: number; z: number };
  /** Kedudukan meter bulat dari genggaman, bagi badan yang melindungi kedudukan biasa. */
  meter?: { y: number; z: number };
  /** Skrin digital segi empat pada hendal, menggantikan meter bulat. */
  skrin?: { y: number; z: number; condong: number; lebar: number; tinggi: number };
  /** Panel meter kokpit, hanya dalam pandangan penunggang. */
  panel?: PanelMeter;
  bicycle?: BicycleSet;
  /** `swing` ialah nisbah bukaan pintu berbanding pintu asas. */
  cabin?: Cabin & {
    hinge: number;
    door: number;
    swing: number;
    /** Skrin radio pada panel tengah dan muka meter, dalam ruang kenderaan. */
    skrin?: { x: number; y: number; z: number; condong: number; serong: number; lebar: number; tinggi: number };
    dail?: { x: number; y: number; z: number; condong: number; lebar: number; tinggi: number };
  };
  /** Gantungan: badan sahaja bergerak, roda kekal di tanah. */
  pitch: number;
  roll: number;
  heave: number;
}

export const rideFit: { current: RideFit | null } = { current: null };

const steerAxis = new Vector3();
const turn = new Quaternion();

/** Putar satu titik bersama hendal mengikut paksi kemudi yang condong. */
export function steerPoint(axis: NonNullable<RideFit["axis"]>, steer: number, point: Vector3): Vector3 {
  const angle = -Math.max(-1, Math.min(1, steer)) * RIDER_STEER_ANGLE;
  turn.setFromAxisAngle(steerAxis.set(0, axis.ya - axis.y, axis.za - axis.z).normalize(), angle);
  point.y -= axis.y;
  point.z -= axis.z;
  point.applyQuaternion(turn);
  point.y += axis.y;
  point.z += axis.z;
  return point;
}
