import { PETROL_PRICE_PER_L, type VehicleModel } from "./catalog";
import { BATTERY_PER_KM, batterySpeedFactor, chargeCost, drainBattery } from "./scooter-economy";

export function lowEnergyPercent(energy: VehicleModel["energy"]): number {
  return energy === "elektrik" ? 20 : 10;
}

export function consumeEnergy(model: VehicleModel, fuel: number, metres: number): number {
  switch (model.energy) {
    case "manusia":
      return fuel;
    case "elektrik":
      return drainBattery(fuel, metres * (model.perKm / BATTERY_PER_KM));
    case "petrol":
      return Math.max(0, fuel - (Math.max(0, metres) * model.perKm) / 1000);
  }
}

export function refillCost(model: VehicleModel, fuel: number, capacity: number): number {
  switch (model.energy) {
    case "manusia":
      return 0;
    case "elektrik":
      return chargeCost(fuel, capacity);
    case "petrol":
      return Math.round(Math.max(0, capacity - fuel) * PETROL_PRICE_PER_L * 100) / 100;
  }
}

export function rangeKm(model: VehicleModel, fuel: number): number {
  return model.energy === "manusia" ? Number.POSITIVE_INFINITY : Math.max(0, fuel) / model.perKm;
}

export function energySpeedFactor(model: VehicleModel, fuel: number, capacity: number): number {
  switch (model.energy) {
    case "manusia":
      return 1;
    case "elektrik":
      return batterySpeedFactor(fuel, capacity);
    case "petrol":
      return fuel > 0 ? 1 : 1.6 / model.topSpeed;
  }
}
