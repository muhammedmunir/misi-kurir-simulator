import { createSession, interact } from "@/lib/delivery-system";
import { DESK, testDeps } from "@/test/delivery-fixtures";
import { expect, it } from "vitest";
import { isPallet } from "./pallet";

it("mengisi rak mengikut kenderaan dan tidak membuang palet apabila bertukar ke motor", () => {
  const deps = testDeps();
  const ctx = { onFoot: true, vehicle: "lori", palletBatch: 4 } as const;
  const initial = interact(createSession(), DESK, 1000, deps, ctx).session;
  expect(initial.inbound.filter(isPallet)).toHaveLength(4);
  const again = interact(initial, DESK, 2000, deps, ctx).session;
  expect(again.inbound).toEqual(initial.inbound);
  const motor = interact(again, DESK, 3000, deps, { onFoot: true, vehicle: "motor" }).session;
  expect(motor.inbound.filter(isPallet)).toEqual(initial.inbound);
  expect(motor.inbound.some((packet) => !isPallet(packet))).toBe(true);
});
