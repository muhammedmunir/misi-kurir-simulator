import { afterEach, expect, it } from "vitest";
import { stepFoot } from "./foot";
import { SOLO_START } from "./new-game-start";
import { playerMutable as s } from "./state";
import { restoreWorld } from "./world-state";

afterEach(() => restoreWorld(SOLO_START));

it("kurier tidak bergerak atau berpusing semasa panel terbuka walaupun kekunci ditahan", () => {
  restoreWorld({ ...SOLO_START, onFoot: true });
  const { x, z } = s.pos;
  const pandang = s.viewYaw;
  for (let i = 0; i < 60; i++) expect(stepFoot(1, 1, false, 0, true, false, 1 / 60).angle).toBeNull();
  expect(s.pos).toMatchObject({ x, z });
  expect(s.viewYaw).toBe(pandang);
  for (let i = 0; i < 60; i++) stepFoot(1, 1, false, 0, false, false, 1 / 60);
  expect(Math.hypot(s.pos.x - x, s.pos.z - z)).toBeGreaterThan(0.5);
});
