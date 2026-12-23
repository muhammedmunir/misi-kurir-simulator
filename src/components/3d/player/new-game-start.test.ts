import { LANE_OFFSET } from "@/lib/npc-traffic";
import { canMount } from "@/vehicles/motor-state";
import { describe, expect, it } from "vitest";
import { ROAD_LINES, WORLD_RING } from "../road-tiles";
import { MOTOR_RADIUS, PLAYER_RADIUS, resolveCircle, worldColliders } from "../world-collision";
import { SOLO_START } from "./new-game-start";

describe("titik mula solo", () => {
  it("bermula sekurang-kurangnya 6 m dari garis laluan trafik", () => {
    for (const axis of ["x", "z"] as const) {
      for (const road of [-WORLD_RING, ...ROAD_LINES, WORLD_RING]) {
        for (const offset of [-LANE_OFFSET, LANE_OFFSET]) {
          expect(Math.abs(SOLO_START.pos[axis] - road - offset)).toBeGreaterThanOrEqual(6);
        }
      }
    }
  });

  it("pemain dan basikal bebas halangan, kenderaan menghadap jalan dan cukup dekat untuk naik", () => {
    const colliders = worldColliders();
    expect(resolveCircle(SOLO_START.pos, PLAYER_RADIUS, colliders).hit).toBe(false);
    expect(resolveCircle(SOLO_START.motor, MOTOR_RADIUS, colliders).hit).toBe(false);
    expect(canMount(SOLO_START.pos, { ...SOLO_START.motor, speed: 0 })).toBe(true);
    expect(SOLO_START.onFoot).toBe(true);
    expect(SOLO_START.motor.heading).toBe(Math.PI);
    expect(SOLO_START.pandang).toBe(0);
  });
});
