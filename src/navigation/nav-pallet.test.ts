import { deliveringTo } from "@/test/delivery-fixtures";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { expect, it } from "vitest";
import { currentNavTarget } from "./nav";

it("mengarahkan palet ke pusat dok, bukan ke pintu kilang", () => {
  const [factory] = INDUSTRIAL_ZONES;
  const initial = deliveringTo([factory]);
  const session = { ...initial, cargo: initial.cargo.map((p) => ({ ...p, pallet: true })) };
  expect(currentNavTarget(session)?.position).toEqual({ x: factory.parking?.x, z: factory.parking?.z });
  expect(currentNavTarget(initial)?.position).toEqual(factory.position);
});
