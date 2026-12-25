import { interact } from "@/lib/delivery-system";
import { deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { expect, it } from "vitest";
import { takeFromMotor } from "./carry";
import { PALLET_REWARD_MIN } from "./pallet";

it("punggah palet kilang semasa sahaja dan kreditkan jumlah wang dan XP", () => {
  const [here, elsewhere] = INDUSTRIAL_ZONES;
  const initial = deliveringTo([here, here, elsewhere]);
  const session = { ...initial, carry: [], cargo: initial.cargo.map((p) => ({ ...p, pallet: true })) };
  const taken = takeFromMotor(session, here.position, 2000);
  const result = interact(session, here, 3000, testDeps([0]), { onFoot: false, vehicle: "lori" });
  expect(result.result).toMatchObject({
    action: "deliver",
    message: "Palet dipunggah: 2",
    reward: 2 * PALLET_REWARD_MIN,
    xpReward: 240,
  });
  expect(result.session.cargo.map((p) => p.status)).toEqual(["delivered", "delivered", "out_for_delivery"]);
  expect(result.session.tally).toEqual({ earned: 2 * PALLET_REWARD_MIN, xp: 240 });
  expect(taken.interactionMessage).toBe("Palet dipunggah di dok kilang");
});
