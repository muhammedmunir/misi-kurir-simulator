import type { CargoLimits } from "@/delivery/manifest";
import { STARTER_CARGO } from "@/lib/delivery-system";
import { MOTOR_PHYS } from "./motor-physics";
import { BATTERY_PER_KM, SCOOTER_BASE_ACCEL } from "./scooter-economy";

export interface VehicleModel {
  id: string;
  name: string;
  /** Jenis tenaga: manusia = kayuh, elektrik = bateri, petrol = enjin. */
  energy: "manusia" | "petrol" | "elektrik";
  /** Jenis kenderaan (Pelan 041, van: 042): penentu model 3D, label dan physics casis. */
  kind: "basikal" | "motor" | "kereta" | "van" | "lori";
  /** Level untuk membelinya; simulasi dalam `src/career/kerjaya.test.ts` menjaga supaya wang dan level sampai serentak. */
  minLevel?: number;
  tier: number;
  price: number;
  topSpeed: number;
  accel: number;
  capacity: number;
  perKm: number;
  cargo: CargoLimits;
}

export const STARTER_VEHICLE_ID = "basikal";
export const SCOOTER_ID = "gen-2-matic";
export const PETROL_PRICE_PER_L = 2.05;

export const VEHICLE_CATALOG: readonly VehicleModel[] = [
  {
    id: STARTER_VEHICLE_ID,
    name: "Basikal",
    energy: "manusia",
    kind: "basikal",
    tier: 0,
    price: 0,
    topSpeed: 6.5,
    accel: 0.35,
    capacity: 0,
    perKm: 0,
    cargo: { maxVolume: 12, maxWeight: 10 },
  },
  {
    id: SCOOTER_ID,
    name: "E-Skuter Gen-2",
    energy: "elektrik",
    kind: "motor",
    tier: 1,
    price: 650,
    minLevel: 3,
    topSpeed: MOTOR_PHYS.maxSpeed,
    accel: SCOOTER_BASE_ACCEL,
    capacity: 5,
    perKm: BATTERY_PER_KM,
    cargo: STARTER_CARGO,
  },
  {
    id: "e-moto-pantas",
    name: "E-Moto Pantas",
    energy: "elektrik",
    kind: "motor",
    tier: 2,
    price: 1200,
    minLevel: 5,
    topSpeed: 26,
    accel: 0.75,
    capacity: 8,
    perKm: 0.3,
    cargo: { maxVolume: 28, maxWeight: 22 },
  },
  {
    id: "e-moto-prestasi",
    name: "E-Moto Prestasi",
    energy: "elektrik",
    kind: "motor",
    tier: 3,
    price: 2000,
    minLevel: 5,
    topSpeed: 29,
    accel: 0.9,
    capacity: 11,
    perKm: 0.35,
    cargo: { maxVolume: 36, maxWeight: 28 },
  },
  {
    id: "kapcai-110",
    name: "Kapcai 110",
    energy: "petrol",
    kind: "motor",
    tier: 1,
    price: 800,
    minLevel: 5,
    topSpeed: 24,
    accel: 0.6,
    capacity: 4,
    perKm: 0.15,
    cargo: { maxVolume: 22, maxWeight: 18 },
  },
  {
    id: "motor-150",
    name: "Motor 150",
    energy: "petrol",
    kind: "motor",
    tier: 2,
    price: 1400,
    minLevel: 5,
    topSpeed: 27,
    accel: 0.75,
    capacity: 7,
    perKm: 0.18,
    cargo: { maxVolume: 30, maxWeight: 24 },
  },
  {
    id: "sport-250",
    name: "Sport 250",
    energy: "petrol",
    kind: "motor",
    tier: 3,
    price: 2200,
    minLevel: 5,
    topSpeed: 30,
    accel: 0.9,
    capacity: 10,
    perKm: 0.22,
    cargo: { maxVolume: 38, maxWeight: 30 },
  },
  {
    id: "hatchback-13",
    name: "Hatchback 1.3",
    energy: "petrol",
    kind: "kereta",
    tier: 1,
    price: 2800,
    minLevel: 10,
    topSpeed: 25,
    accel: 0.55,
    capacity: 30,
    perKm: 0.3,
    cargo: { maxVolume: 50, maxWeight: 40 },
  },
  {
    id: "sedan-16",
    name: "Sedan 1.6",
    energy: "petrol",
    kind: "kereta",
    tier: 2,
    price: 4200,
    minLevel: 10,
    topSpeed: 28,
    accel: 0.7,
    capacity: 40,
    perKm: 0.34,
    cargo: { maxVolume: 62, maxWeight: 52 },
  },
  {
    // Van kargo (Pelan 042): kerja pukal ke premis perniagaan. Lebih perlahan dan
    // lebih mahal sekilometer daripada kereta, tetapi muat kotak pukal yang tidak
    // muat dalam kenderaan lain.
    id: "van-kargo",
    name: "Van Kargo 2.0",
    energy: "petrol",
    kind: "van",
    tier: 1,
    price: 5500,
    minLevel: 15,
    topSpeed: 22,
    accel: 0.45,
    capacity: 55,
    perKm: 0.45,
    cargo: { maxVolume: 400, maxWeight: 250 },
  },
  {
    id: "lori-kargo",
    name: "Lori Kargo 3 Tan",
    energy: "petrol",
    kind: "lori",
    tier: 1,
    price: 18000,
    minLevel: 20,
    topSpeed: 17,
    accel: 0.3,
    capacity: 120,
    perKm: 0.9,
    cargo: { maxVolume: 4800, maxWeight: 3000 },
  },
];

export function modelOf(id: string): VehicleModel | undefined {
  return VEHICLE_CATALOG.find((model) => model.id === id);
}

export type NamaKenderaan = "basikal" | "motor" | "kereta" | "van" | "lori";

/** Kata yang dilihat pemain untuk kenderaannya. */
export function namaKenderaan(id = ""): NamaKenderaan {
  const model = modelOf(id);
  if (model?.kind === "kereta" || model?.kind === "van" || model?.kind === "lori") return model.kind;
  return model?.energy === "manusia" ? "basikal" : "motor";
}

/** Stor menulis "motor" untuk semua kenderaan; "Motor" di tengah ayat ialah nama tempat dan dikekalkan. */
export function sebutKenderaan(teks: string, id?: string): string {
  const nama = namaKenderaan(id);
  return teks.replace(/\bmotor\b/, nama).replace(/^Motor\b/, nama[0].toUpperCase() + nama.slice(1));
}

/**
 * Kenderaan "serupa kereta" (Pelan 042): casis beroda empat tanpa condong,
 * masuk/keluar pintu pemandu, kamera kereta. Van berkelakuan seperti kereta
 * kecuali kerja pukal dan saiz badannya.
 */
export function isCarLike(kind: VehicleModel["kind"] | undefined): boolean {
  return kind === "kereta" || kind === "van" || kind === "lori";
}
