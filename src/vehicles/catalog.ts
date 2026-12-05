import type { CargoLimits } from "@/delivery/manifest";
import { STARTER_CARGO } from "@/lib/delivery-system";
import { MOTOR_PHYS } from "./motor-physics";
import { BATTERY_PER_KM, SCOOTER_BASE_ACCEL } from "./scooter-economy";

export interface VehicleModel {
  id: string;
  name: string;
  energy: "manusia" | "petrol" | "elektrik";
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
    tier: 1,
    price: 650,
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
    tier: 2,
    price: 1500,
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
    tier: 3,
    price: 3600,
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
    tier: 1,
    price: 800,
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
    tier: 2,
    price: 1800,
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
    tier: 3,
    price: 4000,
    topSpeed: 30,
    accel: 0.9,
    capacity: 10,
    perKm: 0.22,
    cargo: { maxVolume: 38, maxWeight: 30 },
  },
];

export function modelOf(id: string): VehicleModel | undefined {
  return VEHICLE_CATALOG.find((model) => model.id === id);
}
