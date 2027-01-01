/** Ukuran tunggangan setiap kenderaan rupa baharu, dikira daripada titik yang diukur pada model. */
import { jenisTopi } from "../jenis-topi";
import { letakPapan } from "../papan-pemuka";
import type { RideFit } from "../ride-fit";
import { SKRIN_BASIKAL } from "./basikal-moden";
import { DATA, MODEL } from "./kenderaan";
import { panelKokpit } from "./kokpit";
import { SKRIN_MOTO } from "./moto-elektrik";

/**
 * Kabin: pinggul, tempat duduk dan stereng diukur di dalam cengkerang model, bukan pada model asas. `kaca` ialah z kaki
 * cermin depan di tengah; `lengkung` ialah kadar kaki itu berundur ke arah tiang.
 */
export const KABIN: Record<
  string,
  {
    hip: number;
    seatZ: number;
    belt: number;
    edge: number;
    wheelY: number;
    wheelZ: number;
    kaca: number;
    lengkung?: number;
  }
> = {
  hatchback: { hip: 0.46, seatZ: 0.09, belt: 0.92, edge: 0.8, wheelY: 0.88, wheelZ: 0.52, kaca: 0.95, lengkung: 1 },
  sedan: { hip: 0.45, seatZ: 0.24, belt: 0.94, edge: 0.82, wheelY: 0.87, wheelZ: 0.67, kaca: 1.13, lengkung: 1 },
  van: { hip: 0.8, seatZ: 0.8, belt: 1.12, edge: 0.88, wheelY: 1.2, wheelZ: 1.24, kaca: 1.6, lengkung: 0.43 },
  lori: { hip: 1.12, seatZ: 2.15, belt: 1.5, edge: 0.975, wheelY: 1.55, wheelZ: 2.58, kaca: 3.03, lengkung: 0.12 },
};

/**
 * `lintas` ialah titik tertinggi buku lali semasa kaki melangkah naik: di hadapan pelana bagi badan rendah,
 * atau di atas pelana dan di hadapan peti bagi motor bertangki.
 */
const DUA: Record<string, Pick<RideFit, "lean" | "stepThrough" | "lintas" | "skrin" | "meter">> = {
  "e-skuter": { lean: -0.1, stepThrough: true, lintas: { y: 0.6, z: 0.12 } },
  "e-moto-pantas": { lean: -0.1, stepThrough: true, lintas: { y: 0.6, z: 0.12 } },
  "e-moto-prestasi": { lean: 0.12, lintas: { y: 1, z: -0.3 }, skrin: SKRIN_MOTO },
  "kapcai-110": { lean: -0.04, meter: { y: 0.052, z: -0.004 }, stepThrough: true, lintas: { y: 0.73, z: 0.12 } },
  "kapcai-150": { lean: 0.02, stepThrough: true, lintas: { y: 0.78, z: 0.1 } },
  "sport-250": { lean: 0.3, meter: { y: 0.1, z: 0.12 }, lintas: { y: 1.02, z: -0.3 } },
  basikal: { lean: -0.08, stepThrough: true, lintas: { y: 0.65, z: 0.13 }, skrin: SKRIN_BASIKAL },
};

export function ukuranTunggang(id: string): RideFit {
  const nama = MODEL[id];
  const d = DATA[nama];
  const kosong = { pitch: 0, roll: 0, heave: 0 };
  const k = KABIN[nama];
  if (k && d.pintu) {
    const x = nama === "lori" ? -0.45 : -0.37;
    const { skrin, dail } = letakPapan(nama, { ...k, x });
    return {
      ...kosong,
      cabin: {
        ...k,
        x,
        skrin,
        dail,
        front: k.wheelZ + 0.43,
        hinge: d.pintu.z,
        door: d.pintu.z - d.pintu.belakang,
        swing: 0.78,
      },
    };
  }
  if (!d.pelana || !d.genggam || !d.paksi) throw new Error(`Ukuran tunggangan tiada: ${id}`);
  const [depan, belakang] = d.roda;
  return {
    ...kosong,
    ...DUA[nama],
    panel: panelKokpit(nama),
    topi: jenisTopi(id),
    seat: d.pelana,
    grip: d.genggam,
    axis: d.paksi,
    ...(d.tapak && { peg: d.tapak }),
    ...(d.engkol && {
      bicycle: {
        scale: 1,
        radius: belakang.r,
        seat: d.pelana,
        front: depan.z,
        rear: belakang.z,
        grip: d.genggam,
        crank: { y: d.engkol.y, z: d.engkol.z },
        crankArm: d.engkol.lengan,
      },
    }),
  };
}
