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

export interface FuelQuote {
  cost: number;
  litres: number;
  allowed: boolean;
}

export type FuelChoice = 10 | 20 | "penuh";

function wholeSen(amount: number): number {
  return Math.floor(amount * 100 + 1e-9) / 100;
}

export function fuelQuote(
  model: VehicleModel,
  fuel: number,
  capacity: number,
  money: number,
  choice: FuelChoice,
): FuelQuote {
  const empty = { cost: 0, litres: 0, allowed: false };
  if (!Number.isFinite(money)) return empty;
  if (model.energy !== "petrol" || fuel >= capacity) return empty;
  const fullCost = refillCost(model, fuel, capacity);
  if (choice !== "penuh") {
    const amount = choice;
    if (money < amount || fullCost <= amount) return empty;
    return { cost: amount, litres: amount / PETROL_PRICE_PER_L, allowed: true };
  }
  if (money >= fullCost && fullCost > 0) return { cost: fullCost, litres: capacity - fuel, allowed: true };
  const budget = wholeSen(Math.min(money, fullCost));
  if (budget <= 0) return empty;
  return {
    cost: budget,
    litres: Math.min(capacity - fuel, budget / PETROL_PRICE_PER_L),
    allowed: true,
  };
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
