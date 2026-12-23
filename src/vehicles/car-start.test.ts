/**
 * Pelan 041 E4: titik mula motor bebas halangan; petak gudang diuji dalam petak-gudang.test.ts.
 * Badannya 4.4 m — pastikan kedua-dua bulatan badan bebas daripada perintang
 * dunia supaya kereta tidak spawn di dalam dinding gudang.
 */
import { COLLIDERS } from "@/components/3d/player/colliders";
import { expect, it } from "vitest";
import { CAR_RADIUS, carCircles } from "./car";

it("kedua-dua bulatan badan kereta di MOTOR_START bebas daripada COLLIDERS", () => {
  // MOTOR_START = { x: 2, z: 2 }, heading 0 (menghala +z).
  const circles = carCircles({ x: 2, z: 2, heading: 0 });
  expect(circles).toHaveLength(2);
  for (const c of circles) {
    for (const b of COLLIDERS) {
      const overlapX = c.x > b.minX - CAR_RADIUS && c.x < b.maxX + CAR_RADIUS;
      const overlapZ = c.z > b.minZ - CAR_RADIUS && c.z < b.maxZ + CAR_RADIUS;
      if (!overlapX || !overlapZ) continue;
      const nx = Math.min(Math.max(c.x, b.minX), b.maxX);
      const nz = Math.min(Math.max(c.z, b.minZ), b.maxZ);
      const dx = c.x - nx;
      const dz = c.z - nz;
      expect(dx * dx + dz * dz, `bulatan (${c.x}, ${c.z}) menembusi ${JSON.stringify(b)}`).toBeGreaterThanOrEqual(
        CAR_RADIUS * CAR_RADIUS,
      );
    }
  }
});
