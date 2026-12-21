import { useGameStateStore as game } from "@/store/gamestate";
import { expect, it } from "vitest";
import { advanceMission, badges, careerForMinutes, nextDay, progressCareer } from "./missions";
it("ganjaran mingguan sekali sahaja dan mula semula pada hari kelapan", () => {
  game.getState().createNewGame("Nora");
  const deliver = () => game.getState().recordMissionEvents(["delivered"]);
  for (let i = 0; i < 19; i++) deliver();
  const money = game.getState().player?.money ?? 0;
  deliver();
  deliver();
  expect(game.getState().player?.money).toBe(money + 100);
  const c = game.getState().career;
  expect(nextDay(c, 1440).weekly?.[0].progress).toBe(20);
  expect(nextDay(c, 7 * 1440).weekly?.[0].progress).toBe(0);
});
it("lencana kekal tetapi hari lewat tidak layak", () => {
  const c = progressCareer(careerForMinutes(0), ["delivered"], 100, (m) => advanceMission(m, "delivered"));
  expect(nextDay(c, 1440).badges).toEqual(badges.slice(0, 3));
  expect(nextDay({ ...c, late: 1 }, 1440).badges).toEqual(badges.slice(0, 2));
});
