import { STARTER_CARGO } from "@/lib/delivery-system";
import type { Vehicle } from "@/types/game";

export const BATTERY_PER_KM = 0.25;
export const SCOOTER_BASE_ACCEL = 0.6;

export function scooterOf(vehicles: readonly Vehicle[]) {
  return vehicles.find((vehicle) => vehicle.type === "matic" && vehicle.owned);
}

export function drainBattery(fuel: number, metres: number) {
  return Math.max(0, fuel - (Math.max(0, metres) * BATTERY_PER_KM) / 1000);
}

export function batterySpeedFactor(fuel: number, capacity: number) {
  if (capacity <= 0) return 0.4;
  return 0.4 + 0.6 * Math.min(1, Math.max(0, fuel / (capacity * 0.2)));
}

export function chargeCost(fuel: number, capacity: number) {
  return Math.round(Math.max(0, capacity - fuel) * 100) / 100;
}

type Upgrade = { price: number; specs: Partial<Vehicle["specs"]> };
export const SCOOTER_UPGRADES = {
  kapasiti: [
    { price: 120, specs: { cargoCapacity: 26, cargoWeight: 20 } },
    { price: 250, specs: { cargoCapacity: 32, cargoWeight: 25 } },
    { price: 450, specs: { cargoCapacity: 40, cargoWeight: 32 } },
  ],
  pecutan: [
    { price: 150, specs: { acceleration: 0.72 } },
    { price: 300, specs: { acceleration: 0.84 } },
    { price: 500, specs: { acceleration: 0.96 } },
  ],
  bateri: [
    { price: 100, specs: { fuelCapacity: 6.5 } },
    { price: 200, specs: { fuelCapacity: 8 } },
    { price: 350, specs: { fuelCapacity: 10 } },
  ],
} satisfies Record<string, Upgrade[]>;

export type ScooterUpgradeKind = keyof typeof SCOOTER_UPGRADES;

export function upgradeLevel(vehicle: Vehicle, kind: ScooterUpgradeKind) {
  return SCOOTER_UPGRADES[kind].filter(({ specs }: Upgrade) =>
    (Object.keys(specs) as (keyof Vehicle["specs"])[]).every(
      (key) => vehicle.specs[key] >= (specs[key] ?? Number.POSITIVE_INFINITY),
    ),
  ).length;
}

export function applyScooterUpgrade(
  vehicle: Vehicle,
  kind: ScooterUpgradeKind,
): { ok: true; vehicle: Vehicle; price: number } | { ok: false; reason: string } {
  if (vehicle.type !== "matic" || !vehicle.owned) return { ok: false, reason: "Tiada skuter milik pemain" };
  const upgrade = SCOOTER_UPGRADES[kind][upgradeLevel(vehicle, kind)];
  if (!upgrade) return { ok: false, reason: "Tahap maksimum" };
  return { ok: true, price: upgrade.price, vehicle: { ...vehicle, specs: { ...vehicle.specs, ...upgrade.specs } } };
}

export function cargoLimitsOf(scooter?: Vehicle) {
  return scooter ? { maxVolume: scooter.specs.cargoCapacity, maxWeight: scooter.specs.cargoWeight } : STARTER_CARGO;
}
