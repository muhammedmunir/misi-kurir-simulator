import { afterEach, expect, it } from "vitest";
import { SOLO_START } from "./new-game-start";
import { getWorldState, playerState, restoreWorld } from "./world-state";

afterEach(() => restoreWorld(SOLO_START));

it("memindahkan pejalan kaki tidak memusingkan kamera ke arah kenderaan", () => {
  restoreWorld(SOLO_START);
  restoreWorld({ ...getWorldState(), pos: { x: 60, z: 29 } });
  expect(playerState.getHeading()).toBe(0);
  expect(getWorldState().motor.heading).toBe(Math.PI);
});

it("pemandu melihat ke arah kenderaan, dan arah rosak dalam simpanan diabaikan", () => {
  restoreWorld({ ...SOLO_START, onFoot: false });
  expect(playerState.getHeading()).toBe(Math.PI);
  expect(getWorldState()).not.toHaveProperty("pandang");
  restoreWorld({ ...SOLO_START, pandang: "x" as unknown as number });
  expect(playerState.getHeading()).toBe(Math.PI);
});
