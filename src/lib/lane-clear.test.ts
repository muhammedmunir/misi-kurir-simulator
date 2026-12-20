import { MOTOR_RADIUS, resolveCircle } from "@/components/3d/world-collision";
import { expect, it } from "vitest";
import { applyLaneClear, generateNPCTraffic, liveTrafficRects, requestLaneClear, setLiveTraffic } from "./npc-traffic";

it("arahan sebelum model siap mengosongkan simpang pada bingkai trafik pertama", () => {
  const cross = generateNPCTraffic(1, () => 0.6);
  cross[0].roadAxis = "x";
  cross[0].roadValue = -40;
  cross[0].position = { x: 2, z: -43 };
  setLiveTraffic(cross);
  expect(resolveCircle({ x: 2, z: -44.5 }, MOTOR_RADIUS, liveTrafficRects()).z).toBeCloseTo(-44.6);
  setLiveTraffic([]);
  requestLaneClear();
  applyLaneClear([]);
  const moved = applyLaneClear(cross);
  setLiveTraffic(moved);
  expect(moved[0].position.z).toBe(117);
  expect(liveTrafficRects()).toHaveLength(0);
  expect(applyLaneClear(cross)).toBe(cross);
});
