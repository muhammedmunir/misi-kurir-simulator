/**
 * Meter dan cermin sisi bagi kenderaan rupa ringan. Kedudukannya dikira daripada mata penunggang, supaya kedua-duanya
 * masuk ke dalam gambar pada skrin telefon. Koordinat kenderaan dengan hendal lurus; +x ialah kiri penunggang.
 */
import { type BufferGeometry, CircleGeometry, Matrix4 } from "three";
import { bicycleSetFor } from "./bicycle-motion";
import { trafficCarSize } from "./car-models";
import type { PanelMeter } from "./dail";
import { cabin } from "./driving";
import { panelRingan } from "./kokpit-ringan";
import { letakPapan } from "./papan-pemuka";
import { playerCarFit } from "./player-car-fit";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { type Point, bevel, colored, oval, trim, tube, tyre } from "./vehicle-parts";

export interface MeterRingan {
  titik: Point;
  /** Muka mendongak sebanyak ini daripada tegak (rad). */
  condong: number;
  jejari: number;
  /** Skrin segi empat menggantikan dail bulat. */
  skrin?: { lebar: number; tinggi: number };
}
export interface CerminRingan {
  /** Pusat cermin kiri; yang kanan ialah pantulannya. */
  titik: Point;
  /** Pangkal tangkainya pada hendal atau pintu. */
  pangkal: Point;
  /** Separuh lebar dan separuh tinggi kaca. */
  lebar: number;
  tinggi: number;
  /** Kaca berpaling ke arah penunggang (rad). */
  paling: number;
}
export interface Kelengkapan {
  meter: MeterRingan;
  cermin: CerminRingan;
  /** Panel penuh yang menggantikan meter bulat dalam pandangan penunggang. */
  panel?: PanelMeter;
  /** Papan pemuka kereta, dan tempat meter serta skrin radionya. */
  papan?: { kelas: KelasKereta } & Pick<ReturnType<typeof letakPapan>, "dail" | "skrin">;
  /** Paksi tegak hendal; tiada pada kereta. */
  paksiZ?: number;
  /** Hujung belakang kenderaan dan aras pandangan belakang. */
  belakang: number;
  aras: number;
}

export type KelasKereta = "hatchback" | "sedan" | "van" | "lori";
const KELAS: Record<string, KelasKereta> = {
  "car-kit/sedan": "sedan",
  "car-kit/delivery": "van",
  "car-kit/delivery-flat": "lori",
};

const BESAR = ["motor-150", "e-moto-prestasi"];

export function meterMotor(id: string): MeterRingan {
  const titik: Point =
    id === "sport-250" ? [0, 1.086, 0.275] : BESAR.includes(id) ? [0, 1.098, 0.362] : [0, 1.128, 0.345];
  return { titik, condong: 0.85, jejari: 0.052 };
}
export const cerminMotor = (id: string): CerminRingan => ({
  titik: [0.29, 1.2, 0.42],
  pangkal: id === "sport-250" || BESAR.includes(id) ? [0.196, 1.035, 0.268] : [0.15, 1.035, 0.35],
  lebar: 0.062,
  tinggi: 0.041,
  paling: 0.32,
});
export const METER_BASIKAL: MeterRingan = {
  titik: [-0.035, 1.062, 0.385],
  condong: 0.9,
  jejari: 0,
  skrin: { lebar: 0.05, tinggi: 0.068 },
};
export const CERMIN_BASIKAL: CerminRingan = {
  titik: [0.285, 1.185, 0.44],
  pangkal: [0.222, 1.006, 0.377],
  lebar: 0.046,
  tinggi: 0.04,
  paling: 0.32,
};
export function kelengkapanKereta(model: string): Pick<Kelengkapan, "meter" | "cermin"> {
  const c = cabin(model);
  const { w } = trafficCarSize(model);
  const y = c.wheelY + 0.14;
  // Kabin lori lebar, jadi cerminnya dijulurkan ke hadapan supaya pemandu masih nampak.
  const z = c.front + (w > 2 ? 0.14 : -0.12);
  return {
    meter: { titik: [c.x, c.wheelY + 0.085, c.wheelZ + 0.08], condong: 0.42, jejari: 0.05 },
    cermin: {
      titik: [w / 2 + 0.06, y, z],
      pangkal: [w / 2 - 0.1, y - 0.07, c.front - 0.24],
      lebar: 0.095,
      tinggi: 0.06,
      paling: 0.4,
    },
  };
}

export function kelengkapanRingan(id: string, kereta: boolean): Kelengkapan {
  if (kereta) {
    const { model } = playerCarFit(id);
    const { d, h } = trafficCarSize(model);
    const kelas = KELAS[model] ?? "hatchback";
    const { dail, skrin } = letakPapan(kelas, cabin(model));
    return {
      ...kelengkapanKereta(model),
      papan: { kelas, dail, skrin },
      belakang: -d / 2 - 0.2,
      aras: Math.max(1.2, h * 0.7),
    };
  }
  if (id === "basikal")
    return {
      meter: METER_BASIKAL,
      cermin: CERMIN_BASIKAL,
      paksiZ: bicycleSetFor(false).front,
      belakang: -1.2,
      aras: 1.25,
    };
  return {
    meter: meterMotor(id),
    panel: panelRingan(id, meterMotor(id).titik),
    cermin: cerminMotor(id),
    paksiZ: RIDER_STEER_PIVOT_Z,
    belakang: -1.35,
    aras: 1.25,
  };
}

/** Perumah di belakang muka meter. `z0` ialah paksi hendal apabila geometri dibina relatif kepadanya. */
export function perumahMeter({ titik: [x, y, z], condong, jejari, skrin }: MeterRingan, z0 = 0): BufferGeometry {
  const [s, c] = [Math.sin(condong), Math.cos(condong)];
  const undur = (t: number): Point => [x, y - s * t, z - z0 + c * t];
  if (!skrin) return tube(undur(0.03), undur(0.0015), jejari + 0.008, tyre, 14);
  return bevel([0, 0, 0], [skrin.lebar + 0.012, skrin.tinggi + 0.012, 0.014], tyre, 0.003).applyMatrix4(
    new Matrix4()
      .makeRotationY(Math.PI)
      .multiply(new Matrix4().makeRotationX(-condong))
      .setPosition(...undur(0.0085)),
  );
}

/** Cangkerang, kaca asas dan tangkai sebelah cermin; `sisi` 1 ialah kiri. */
export function buatCermin(c: CerminRingan, sisi: number, z0 = 0, cat = trim, tangkai = 0.006): BufferGeometry[] {
  const [x, y, z] = c.titik;
  const [px, py, pz] = c.pangkal;
  const badan = (g: BufferGeometry) => g.rotateY(sisi * c.paling).translate(sisi * x, y, z - z0);
  return [
    tube([sisi * px, py, pz - z0], [sisi * (x - 0.012), y - c.tinggi * 0.7, z - z0 + 0.004], tangkai, trim, 6),
    badan(oval(cat, c.lebar + 0.008, c.tinggi + 0.007, 0.02)),
    badan(
      colored(new CircleGeometry(1, 12).scale(c.lebar, c.tinggi, 1).rotateY(Math.PI), "#92adbc").translate(
        0,
        0,
        -0.0205,
      ),
    ),
  ];
}
