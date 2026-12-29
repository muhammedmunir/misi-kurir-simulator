import { PARKING_BOXES } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SOLO_START } from "./new-game-start";
import { type MotorTransition, playerMutable } from "./state";
import { finishMotorTransition, kemajuanAngkat, stepTransition, toggleMotor } from "./transition";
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

describe("lori diparkir", () => {
  const parkir = (tempat: { x: number; z: number }, heading: number) => {
    useGameStateStore.setState({ activeVehicleId: "lori-kargo" });
    restoreWorld({ pos: tempat, onFoot: false, motor: { ...tempat, heading } });
    toggleMotor();
    finishMotorTransition();
    return useDeliveryStore.getState().session.lastParking;
  };
  afterEach(() => useDeliveryStore.getState().reset());

  it("di tengah petak alamat bandar dikira betul", () => {
    const { zoneId, box } = PARKING_BOXES[0];
    expect(parkir(box, Math.PI / 2)).toEqual({ zoneId, proper: true });
    expect(parkir({ x: box.x + box.halfX + 2, z: box.z }, Math.PI / 2)).toEqual({ zoneId, proper: false });
  });

  it("di dok kilang seluruh badan mesti muat", () => {
    const dok = INDUSTRIAL_ZONES.find((z) => z.parking);
    if (!dok?.parking) throw new Error("tiada dok");
    const { x, z, halfZ } = dok.parking;
    expect(parkir({ x, z }, 0)).toEqual({ zoneId: dok.id, proper: true });
    expect(parkir({ x, z: z + halfZ - 1 }, 0)).toEqual({ zoneId: dok.id, proper: false });
  });
});

it("motor yang terbaring diangkat dahulu, dan tegak sebelum kurier melangkah naik", () => {
  restoreWorld({ pos: { x: motor.x + 1.3, z: 60 }, onFoot: true, motor });
  toggleMotor();
  const biasa = playerMutable.transition;
  if (biasa?.kind !== "mounting") throw new Error("tidak naik");
  expect(kemajuanAngkat()).toBe(1);
  playerMutable.transition = null;
  restoreWorld({ pos: { x: motor.x + 1.3, z: 60 }, onFoot: true, motor });
  playerMutable.rebah = 1;
  toggleMotor();
  const naik = playerMutable.transition as MotorTransition | null;
  if (naik?.kind !== "mounting") throw new Error("tidak naik");
  expect(naik.approachTime).toBeGreaterThan(biasa.approachTime + 0.8);
  expect(kemajuanAngkat()).toBe(0);
  let lepas = 0;
  while (naik.elapsed < naik.approachTime - 0.05) {
    stepTransition(0.05);
    expect(kemajuanAngkat()).toBeGreaterThanOrEqual(lepas);
    lepas = kemajuanAngkat();
  }
  expect(lepas).toBe(1);
  expect(playerMutable.footSpeed).toBe(0);
  playerMutable.rebah = 0;
});
