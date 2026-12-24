import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { afterEach, beforeEach, expect, it } from "vitest";
import { SOLO_START } from "./new-game-start";
import { playerMutable } from "./state";
import { toggleMotor } from "./transition";
import { restoreWorld } from "./world-state";

const motor = { x: -2.8, z: 60, heading: 0 };
const asal = useGameStateStore.getState();

beforeEach(() => useGameStateStore.setState({ activeVehicleId: STARTER_VEHICLE_ID }));
afterEach(() => {
  playerMutable.transition = null;
  restoreWorld(SOLO_START);
  useGameStateStore.setState(asal, true);
});

it.each([
  ["kiri", 1],
  ["kanan", -1],
])("naik basikal terus dari belah %s tanpa mengelilinginya", (_nama, belah) => {
  restoreWorld({ pos: { x: motor.x + belah * 1.3, z: 60 }, onFoot: true, motor });
  toggleMotor();
  const naik = playerMutable.transition;
  if (naik?.kind !== "mounting") throw new Error("tidak naik");
  expect(Math.sign(naik.side.x - motor.x)).toBe(belah);
  expect(naik.route).toHaveLength(2);
});

it("turun di sebelah kiri, tempat tongkat kenderaan", () => {
  restoreWorld({ pos: { x: motor.x, z: 60 }, onFoot: false, motor });
  toggleMotor();
  expect(playerMutable.transition?.kind).toBe("dismounting");
  expect(playerMutable.transition?.end.x).toBeGreaterThan(motor.x);
});
