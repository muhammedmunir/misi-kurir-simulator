import { INDUSTRIAL_ACCESS_Z, INDUSTRIAL_ROAD_WIDTH } from "@/world/industrial";
import { streetLamps } from "./road-tiles";
export function worldLamps() {
  return [
    ...streetLamps(),
    ...INDUSTRIAL_ACCESS_Z.flatMap((z) =>
      [188, 219, 263, 287].map((x) => ({ x, z: z - INDUSTRIAL_ROAD_WIDTH / 2 + 0.6, rotY: 0 })),
    ),
  ];
}
