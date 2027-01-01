/**
 * Kenderaan rosak atau kehabisan tenaga, dan jalan keluarnya (Pelan 032 langkah 1 hingga 5). Logik tulen.
 *
 * Pemain tidak boleh tersangkut: setiap bayaran mempunyai pilihan percuma apabila wangnya tidak cukup.
 */
import type { Vehicle } from "@/types/game";
import { PETROL_PRICE_PER_L, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { PERLU_SERVIS, kosServis } from "./naik-taraf";

export const ROSAK = 5;
export const HAMPIR_ROSAK = 15;
/** Kenderaan pemain baharu tidak pernah mati di jalan sebelum serahan berjaya yang ketiga. */
export const SERAHAN_SELAMAT = 3;

export type TahapKeadaan = "baik" | "amaran" | "teruk" | "rosak";
export function tahapKeadaan(condition: number, serahan: number): TahapKeadaan {
  if (condition <= ROSAK && serahan >= SERAHAN_SELAMAT) return "rosak";
  if (condition <= HAMPIR_ROSAK) return "teruk";
  return condition <= PERLU_SERVIS ? "amaran" : "baik";
}

/** Amaran yang baru dilintasi sejak `dari`; null jika tiada, supaya setiap satu muncul sekali sahaja. */
export function amaranBaharu(dari: number, ke: number): 30 | 15 | null {
  if (dari > HAMPIR_ROSAK && ke <= HAMPIR_ROSAK) return 15;
  return dari > PERLU_SERVIS && ke <= PERLU_SERVIS ? 30 : null;
}

type Kind = VehicleModel["kind"];
type Kerja = readonly [nama: string, bahagian: number];
const BERODA_DUA: readonly Kerja[] = [
  ["Brek", 2],
  ["Tayar", 3],
];
const KERJA: Record<"basikal" | "elektrik" | "motor" | "kereta", readonly Kerja[]> = {
  basikal: [["Rantai dan gear", 3], ...BERODA_DUA],
  elektrik: [["Motor dan pendawaian", 3], ["Bateri diperiksa", 2], ...BERODA_DUA],
  motor: [["Minyak hitam dan penapis", 3], ["Rantai", 2], ...BERODA_DUA],
  kereta: [
    ["Minyak hitam dan penapis", 4],
    ["Pad brek", 3],
    ["Tayar dan penjajaran", 4],
    ["Bateri diperiksa", 1],
  ],
};

/** Satu harga, dipecahkan kepada kerja mengikut jenis kenderaan. Jumlah barisnya sentiasa sama dengan `kosServis`. */
export function resitServis(v: Vehicle): { nama: string; harga: number }[] {
  const model = modelOf(v.id);
  const jumlah = kosServis(v);
  if (!model || jumlah <= 0) return [];
  const beroda4 = model.kind === "kereta" || model.kind === "van" || model.kind === "lori";
  const kerja =
    KERJA[
      beroda4 ? "kereta" : model.kind === "basikal" ? "basikal" : model.energy === "elektrik" ? "elektrik" : "motor"
    ];
  const penuh = kerja.reduce((n, [, b]) => n + b, 0);
  let sen = 0;
  let bahagian = 0;
  return kerja.map(([nama, b]) => {
    bahagian += b;
    const hingga = Math.round((jumlah * 100 * bahagian) / penuh);
    const harga = (hingga - sen) / 100;
    sen = hingga;
    return { nama, harga };
  });
}

/** Roda dua boleh didorong; kereta, van dan lori perlu ditunda. */
export const bolehDorong = (kind: Kind): boolean => kind === "basikal" || kind === "motor";

const UPAH_TUNDA: Record<Kind, number> = { basikal: 5, motor: 10, kereta: 20, van: 25, lori: 40 };
/** Bayaran kecil ikut jenis; percuma apabila wang tidak cukup. */
export const kosTunda = (kind: Kind, wang: number): number => (wang >= UPAH_TUNDA[kind] ? UPAH_TUNDA[kind] : 0);

/** Petrol yang dihantar Raju ke tempat kenderaan berhenti. */
export const LITER_HANTAR = 2;
const LITER_PERCUMA = 0.5;
export function hantarPetrol(v: Vehicle, wang: number): { liter: number; kos: number } | null {
  const model = modelOf(v.id);
  if (model?.energy !== "petrol") return null;
  const ruang = Math.max(0, v.specs.fuelCapacity - v.fuel);
  const liter = Math.min(LITER_HANTAR, ruang);
  const kos = Math.round((UPAH_TUNDA[model.kind] / 2 + liter * PETROL_PRICE_PER_L) * 100) / 100;
  return wang >= kos ? { liter, kos } : { liter: Math.min(LITER_PERCUMA, ruang), kos: 0 };
}

/** Keadaan selepas Raju membaiki tanpa bayaran: cukup untuk bekerja semula, tetapi belum diservis. */
export const KEADAAN_TUMPANG = 20;
export const bolehTumpang = (v: Vehicle, wang: number): boolean => v.condition < KEADAAN_TUMPANG && wang < kosServis(v);
