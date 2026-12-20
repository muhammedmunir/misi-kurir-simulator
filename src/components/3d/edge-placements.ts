import { industrialGateWalls } from "@/world/industrial";
import type { Placement } from "./city-blocks";
import { neighbourhoods } from "./neighbourhood";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "./road-tiles";
const edge = WORLD_RING + ROAD_WIDTH / 2;
export function edgePlacements() {
  const placements: Placement[] = [];
  function add(model: string, x: number, z: number, w: number, h: number, d: number, rotY = 0) {
    placements.push({ model, x, z, w, h, d, rotY, solid: false });
  }
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 39; col++) {
      const large = (col + 2 * row) % 3 !== 0;
      const x = -168 + col * 9 + (row % 2) * 4 + Math.sin(col * 7 + row) * 2;
      const z = -edge - 10 - row * 10 + Math.cos(col * 3 + row) * 2;
      add(`city-kit-suburban/tree-${large ? "large" : "small"}`, x, z, large ? 9 : 5, large ? 10 : 6, large ? 9 : 5);
    }
  }
  for (const line of ROAD_LINES) {
    for (let side = 0; side < 4; side++) {
      const turn = side * (Math.PI / 2);
      const place = (model: string, offset: number, w: number, h: number, d: number) => {
        const a = line + offset;
        const b = edge + 1.6;
        const positions = [
          [a, b],
          [b, -a],
          [-a, -b],
          [-b, a],
        ];
        const [x, z] = positions[side];
        if (side === 1 && !industrialGateWalls().some(([min, max]) => z >= min + d / 2 && z <= max - d / 2)) return;
        add(`city-kit-roads/${model}`, x, z, w, h, d, turn);
      };
      place("construction-cone", -3, 0.65, 0.85, 0.65);
      place("construction-cone", 0, 0.65, 0.85, 0.65);
      place("road-sign-street", 3, 1.1, 2.1, 0.45);
    }
  }
  for (const [x, z, kind] of neighbourhoods) {
    for (const side of [-1, 1]) add("city-kit-suburban/tree-large", x + side * 9, z - 9, 5, 5.8, 5, side);
    if (kind === "parkir")
      for (const offset of [-6.25, 1.25, 3.75]) add("car-kit/sedan", x + offset, z - 4.55, 1.8, 1.45, 4.5);
    if (kind === "kedai" || kind === "gerai") add("city-kit-suburban/tree-small", x + 8, z + 6, 3, 4, 3);
  }
  return placements;
}
