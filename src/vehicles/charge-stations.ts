import type { VehicleModel } from "./catalog";
import { FUEL_STATIONS } from "./fuel-stations";

type Point = { x: number; z: number };
export type ChargeStation = {
  id: string;
  name: string;
  kind: "cas" | "tukar";
  position: Point;
  halfX: number;
  halfZ: number;
};

export const CHARGE_STATIONS: readonly ChargeStation[] = [
  { id: "stesen-cas-1", name: "Stesen Cas Barat Laut", kind: "cas", position: { x: -148, z: 100 }, halfX: 5, halfZ: 4 },
  { id: "stesen-cas-2", name: "Stesen Cas Tenggara", kind: "cas", position: { x: 108, z: -140 }, halfX: 5, halfZ: 4 },
  { id: "stesen-tukar-1", name: "Stesen Tukar Bateri", kind: "tukar", position: { x: -20, z: 10 }, halfX: 5, halfZ: 4 },
];

export function chargeStationAt(point: Point) {
  return CHARGE_STATIONS.find(
    ({ position, halfX, halfZ }) => Math.abs(point.x - position.x) <= halfX && Math.abs(point.z - position.z) <= halfZ,
  );
}

export function energyStationFor(model: VehicleModel | undefined, from: Point) {
  if (!model || model.energy === "manusia") return null;
  const stations: readonly { name: string; position: Point }[] =
    model.energy === "elektrik" ? CHARGE_STATIONS : FUEL_STATIONS;
  let nearest = null;
  let distance = Number.POSITIVE_INFINITY;
  for (const station of stations) {
    const gap = Math.hypot(station.position.x - from.x, station.position.z - from.z);
    if (gap >= distance) continue;
    nearest = station;
    distance = gap;
  }
  return nearest;
}
