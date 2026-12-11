import { ROAD_WIDTH, type RoadTile, WORLD_RING } from "@/components/3d/road-tiles";
import type { DeliveryZone } from "@/types/delivery";

export const INDUSTRIAL_AREA = { minX: 172, maxX: 300, minZ: -150, maxZ: 10 };
export const INDUSTRIAL_ROAD_WIDTH = 18;
export const INDUSTRIAL_ACCESS_Z = [-120, -40] as const;

/** Sela pagar bandar di sebelah timur, dengan bukaan pada kedua-dua jalan masuk. */
export function industrialGateWalls(): [number, number][] {
  const half = INDUSTRIAL_ROAD_WIDTH / 2;
  const [a, b] = INDUSTRIAL_ACCESS_Z;
  const edge = WORLD_RING + ROAD_WIDTH / 2;
  return [
    [-edge, a - half],
    [a + half, b - half],
    [b + half, edge],
  ];
}

export function isIndustrialPosition(pos: { x: number; z: number }): boolean {
  const a = INDUSTRIAL_AREA;
  const gate = INDUSTRIAL_ACCESS_Z.some((z) => Math.abs(pos.z - z) <= INDUSTRIAL_ROAD_WIDTH / 2);
  return (
    pos.x >= (gate ? WORLD_RING + ROAD_WIDTH / 2 : a.minX) && pos.x <= a.maxX && pos.z >= a.minZ && pos.z <= a.maxZ
  );
}

export const FACTORY_BODY = { width: 20, height: 7, depth: 12 };

export function industrialRoadTiles(): RoadTile[] {
  const w = INDUSTRIAL_ROAD_WIDTH;
  const half = w / 2;
  const start = WORLD_RING + ROAD_WIDTH / 2;
  const crossing = 240;
  const end = 291;
  const horizontal = INDUSTRIAL_ACCESS_Z.flatMap((z): RoadTile[] => [
    { kind: "straight", x: (start + crossing - half) / 2, z, w, len: crossing - half - start, axis: "x" },
    { kind: "cross", x: crossing, z, w, len: w, axis: "z" },
    { kind: "straight", x: (crossing + half + end) / 2, z, w, len: end - crossing - half, axis: "x" },
  ]);
  return [...horizontal, { kind: "straight", x: crossing, z: -80, w, len: 80 - w, axis: "z" }];
}

function factory(id: number, name: string, x: number, roadZ: number): DeliveryZone {
  return {
    id: `zone-industri-${id}`,
    name,
    type: "delivery",
    position: { x, z: roadZ + 17 },
    parking: { x, z: roadZ + 15, halfX: 5, halfZ: 5 },
    lot: { x, z: roadZ + 27 },
    areaCode: "industri",
    description: "Punggah palet di dok kilang",
    receiverHome: false,
    interactable: true,
  };
}

export const INDUSTRIAL_ZONES = [
  factory(1, "Kilang Papan Jaya", 200, -120),
  factory(2, "Gudang Sejuk Timur", 272, -120),
  factory(3, "Kilang Tekstil Seri Murni", 272, -40),
];
