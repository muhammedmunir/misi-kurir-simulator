import { create } from "zustand";

export const STATION_GUIDANCE_FRACTION = 0.15;

export const FUEL_STATIONS = [{ name: "Stesen Minyak Bandar", position: { x: -20, z: -132 }, radius: 7 }] as const;
type FuelStation = (typeof FUEL_STATIONS)[number];
type Point = { x: number; z: number };

export function stationWithin(point: Point, radius?: number) {
  return FUEL_STATIONS.find(
    ({ position, radius: parkingRadius }) =>
      Math.hypot(point.x - position.x, point.z - position.z) <= (radius ?? parkingRadius),
  );
}

/** Pulau di antara dua pam, bukan seluruh kawasan parkir. */
function stationAtPump(point: Point) {
  return FUEL_STATIONS.find(
    ({ position }) => Math.abs(point.x - position.x) <= 1.65 && Math.abs(point.z - position.z) <= 1.25,
  );
}

export function pumpFor(
  point: Point,
  { full, human, electric }: { full: boolean; human: boolean; electric?: boolean },
) {
  return full || human || electric ? undefined : stationAtPump(point);
}

export const useFuelStation = create<{ station: FuelStation | null }>(() => ({ station: null }));
