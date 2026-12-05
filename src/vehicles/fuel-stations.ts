import { create } from "zustand";

export const FUEL_STATIONS = [{ name: "Stesen Minyak Bandar", position: { x: -20, z: 20 }, radius: 7 }] as const;
type FuelStation = (typeof FUEL_STATIONS)[number];
type Point = { x: number; z: number };

export function stationWithin(point: Point, radius?: number) {
  return FUEL_STATIONS.find(
    ({ position, radius: parkingRadius }) =>
      Math.hypot(point.x - position.x, point.z - position.z) <= (radius ?? parkingRadius),
  );
}

export const useFuelStation = create<{ station: FuelStation | null }>(() => ({ station: null }));
