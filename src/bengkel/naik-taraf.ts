/**
 * Naik taraf dan servis untuk semua kenderaan.
 *
 * Tahap dibaca daripada spesifikasi kenderaan yang disimpan, jadi tiada medan simpanan baharu dan naik taraf
 * E-Skuter yang sudah dibeli kekal. E-Skuter mengekalkan jadual asalnya.
 */
import type { CargoLimits } from "@/delivery/manifest";
import type { Vehicle } from "@/types/game";
import { SCOOTER_ID, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { SCOOTER_UPGRADES } from "@/vehicles/scooter-economy";

export type JenisNaik = "kapasiti" | "pecutan" | "bateri";
export const JENIS_NAIK: readonly JenisNaik[] = ["kapasiti", "pecutan", "bateri"];

interface Tahap {
  price: number;
  specs: Partial<Vehicle["specs"]>;
}

const GANDA: Record<JenisNaik, readonly number[]> = {
  kapasiti: [1.2, 1.4, 1.6],
  pecutan: [1.15, 1.3, 1.45],
  bateri: [1.25, 1.5, 1.75],
};
/** Harga sebagai pecahan harga kenderaan; basikal percuma dikira pada RM400. */
const HARGA: Record<JenisNaik, readonly number[]> = {
  kapasiti: [0.1, 0.18, 0.3],
  pecutan: [0.1, 0.18, 0.3],
  bateri: [0.07, 0.12, 0.2],
};
const HARGA_ASAS = 400;

export function tahapNaik(model: VehicleModel, jenis: JenisNaik): readonly Tahap[] {
  if (model.id === SCOOTER_ID) return SCOOTER_UPGRADES[jenis];
  if (jenis === "bateri" && model.energy === "manusia") return [];
  return GANDA[jenis].map((g, i) => ({
    price: Math.round((Math.max(HARGA_ASAS, model.price) * HARGA[jenis][i]) / 10) * 10,
    specs:
      jenis === "kapasiti"
        ? { cargoCapacity: Math.round(model.cargo.maxVolume * g), cargoWeight: Math.round(model.cargo.maxWeight * g) }
        : jenis === "pecutan"
          ? { acceleration: Math.round(model.accel * g * 1000) / 1000 }
          : { fuelCapacity: Math.round(model.capacity * g * 10) / 10 },
  }));
}

const capai = (v: Vehicle, { specs }: Tahap) =>
  (Object.entries(specs) as [keyof Vehicle["specs"], number][]).every(([k, n]) => v.specs[k] >= n);

export function tahapKini(v: Vehicle, jenis: JenisNaik): number {
  const model = modelOf(v.id);
  return model ? tahapNaik(model, jenis).filter((t) => capai(v, t)).length : 0;
}

export function naikTaraf(
  v: Vehicle,
  jenis: JenisNaik,
): { ok: true; vehicle: Vehicle; price: number } | { ok: false; reason: string } {
  const model = modelOf(v.id);
  if (!model || !v.owned) return { ok: false, reason: "Kenderaan belum dimiliki" };
  const t = tahapNaik(model, jenis)[tahapKini(v, jenis)];
  if (!t) return { ok: false, reason: "Tahap maksimum" };
  return { ok: true, price: t.price, vehicle: { ...v, specs: { ...v.specs, ...t.specs } } };
}

/** Model dengan muatan sebenar kenderaan pemain, supaya gudang memberi parsel mengikut kotak yang sudah dibesarkan. */
export function modelBermuatan(v: Vehicle | undefined): VehicleModel | undefined {
  const model = v && modelOf(v.id);
  if (!v || !model) return model;
  const cargo: CargoLimits = { maxVolume: v.specs.cargoCapacity, maxWeight: v.specs.cargoWeight };
  return { ...model, cargo };
}

/** Jarak (m) yang menghabiskan keadaan kenderaan dari 100% ke 0%. */
const JARAK_HAUS = 40_000;
export const PERLU_SERVIS = 30;

export function hauskan(condition: number, metres: number): number {
  return Math.max(0, condition - (Math.max(0, metres) * 100) / JARAK_HAUS);
}

/** Kenderaan yang lama tidak diservis memecut lebih perlahan, tetapi tidak pernah rosak di jalan. */
export function faktorServis(condition: number): number {
  return condition >= PERLU_SERVIS ? 1 : 0.7 + (0.3 * Math.max(0, condition)) / PERLU_SERVIS;
}

export function kosServis(v: Vehicle): number {
  const model = modelOf(v.id);
  if (!model) return 0;
  const penuh = Math.max(HARGA_ASAS, model.price) * 0.04;
  return Math.ceil((penuh * Math.max(0, 100 - v.condition)) / 100);
}
