import { chargeCost } from "./scooter-economy";

export const CHARGE_RATE = { stesen: 0.3, gudang: 0.15 } as const;

export function chargeSeconds(fuel: number, capacity: number, rate: number) {
  const missing = Math.max(0, capacity - fuel);
  return missing === 0 ? 0 : rate > 0 ? missing / rate : Number.POSITIVE_INFINITY;
}

export function chargeTick({
  fuel,
  capacity,
  money,
  rate,
  dt,
}: {
  fuel: number;
  capacity: number;
  money: number;
  rate: number;
  dt: number;
}) {
  if (!(dt > 0 && rate > 0 && money > 0 && fuel < capacity)) return { fuel, cost: 0 };
  const missing = capacity - fuel;
  const cost = Math.min(missing, money, rate * dt);
  return { fuel: cost === missing ? capacity : fuel + cost, cost };
}

export function swapCost(fuel: number, capacity: number) {
  return Math.round(chargeCost(fuel, capacity) * 200) / 100;
}
