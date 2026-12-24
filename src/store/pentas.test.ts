import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { buildSave } from "@/save/save-schema";
import { afterEach, expect, it } from "vitest";
import { useGameStateStore } from "./gamestate";
import { TEMPAT_PENTAS, naikPentas, turunPentas } from "./pentas";

afterEach(() => {
  turunPentas();
  useGameStateStore.getState().resetGame();
});

it("simpanan yang ditulis semasa menu terbuka memakai kedudukan pemain, bukan pentas", () => {
  useGameStateStore.getState().createNewGame("Aina");
  const jauh = { pos: { x: -60, z: 75 }, onFoot: true, motor: { x: -57, z: 75, heading: 1 } };
  restoreWorld(jauh);
  naikPentas();
  expect(getWorldState().pos).toEqual(TEMPAT_PENTAS.pos);
  expect(buildSave(1).world).toMatchObject(jauh);
  turunPentas();
  expect(getWorldState()).toMatchObject(jauh);
});
