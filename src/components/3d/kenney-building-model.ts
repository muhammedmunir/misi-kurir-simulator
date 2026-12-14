import { DELIVERY_ZONES, HOUSE } from "@/lib/delivery-system";
import { type PremiseKind, premiseOf } from "@/world/premises";
import { buildingLayout } from "./city-layout";
import { commercialBuildingSize, suburbanBuildingSize } from "./kenney-building-size";
import { ROAD_LINES } from "./road-tiles";

export { commercialBuildingModel } from "./kenney-building-size";

const ADDRESS_MODELS = {
  rumah: { kit: "city-kit-suburban", model: "building-type-d" },
  flat: { kit: "city-kit-commercial", model: "building-l" },
  kedai: { kit: "city-kit-commercial", model: "building-e" },
  kafe: { kit: "city-kit-commercial", model: "building-c" },
  klinik: { kit: "city-kit-commercial", model: "building-h" },
  bengkel: { kit: "prosedural", model: "bengkel" },
  industri: { kit: "prosedural", model: "industri" },
} as const satisfies Record<PremiseKind, { kit: string; model: string }>;

export function destinationHouses() {
  return DELIVERY_ZONES.flatMap((zone) => {
    const lot = zone.lot;
    if (zone.type !== "delivery" || !lot) return [];
    const kind = premiseOf(zone.id);
    const { kit, model } = ADDRESS_MODELS[kind];
    const size =
      kit === "city-kit-suburban"
        ? suburbanBuildingSize(model)
        : kit === "city-kit-commercial"
          ? commercialBuildingSize(model)
          : kind === "industri"
            ? { w: 15, h: 6.6, d: 10.5 }
            : { w: 10, h: 4.8, d: 8 };
    // Kedalaman bertambah ke belakang lot, bukan ke zon serah terima.
    return [
      {
        kind,
        kit,
        model,
        sign: kind === "rumah" ? null : zone.name,
        x: lot.x,
        z: lot.z + HOUSE.doorOffset - 2 - size.d / 2,
        ...size,
      },
    ];
  });
}

const TREE_MODELS = ["tree-large", "tree-small"] as const;
const TREE_OFFSETS = [
  [-8, -8],
  [8, -8],
  [8, 8],
  [-8, 8],
  [0, 0],
] as const;
const TREE_SIZES = { "tree-large": { w: 4.5, h: 6, d: 4.5 }, "tree-small": { w: 2.5, h: 3.5, d: 2.5 } };
const BLOCK_HALF = (ROAD_LINES[1] - ROAD_LINES[0]) / 2;

export function emptyLotTrees() {
  const occupied = [...buildingLayout(), ...DELIVERY_ZONES.flatMap(({ lot }) => (lot ? [lot] : []))];
  return ROAD_LINES.flatMap((minX, ix) =>
    ROAD_LINES.flatMap((minZ, iz) => {
      const x = minX + BLOCK_HALF;
      const z = minZ + BLOCK_HALF;
      if (occupied.some((lot) => Math.abs(lot.x - x) < BLOCK_HALF && Math.abs(lot.z - z) < BLOCK_HALF)) {
        return [];
      }

      const seed = ix * ROAD_LINES.length + iz;
      return Array.from({ length: 3 + (seed % 3) }, (_, i) => {
        const model = TREE_MODELS[(seed + i) % TREE_MODELS.length];
        const [dx, dz] = TREE_OFFSETS[(seed + i) % TREE_OFFSETS.length];
        return { model, x: x + dx, z: z + dz, ...TREE_SIZES[model] };
      });
    }),
  );
}
