import { useGameStateStore as game } from "@/store/gamestate";
import type { Player } from "@/types/game";
import { expect, it } from "vitest";
import { advanceMission, badges, careerForMinutes, nextDay, progressCareer } from "./missions";
import { hadiahAntara, jumlahXP } from "./tahap";
it("ganjaran mingguan sekali sahaja dan mula semula pada hari kelapan", () => {
  game.getState().createNewGame("Nora");
  const deliver = () => game.getState().recordMissionEvents(["delivered"]);
  for (let i = 0; i < 19; i++) deliver();
  const sebelum = game.getState().player as Player;
  deliver();
  deliver();
  const selepas = game.getState().player as Player;
  const level = hadiahAntara(jumlahXP(sebelum), jumlahXP(selepas));
  expect(selepas.money).toBe(sebelum.money + 100 + level);
  const c = game.getState().career;
  expect(nextDay(c, 1440).weekly?.[0].progress).toBe(20);
  expect(nextDay(c, 7 * 1440).weekly?.[0].progress).toBe(0);
});
it("lencana kekal tetapi hari lewat tidak layak", () => {
  const c = progressCareer(careerForMinutes(0), ["delivered"], 100, (m) => advanceMission(m, "delivered"));
  expect(nextDay(c, 1440).badges).toEqual(badges.slice(0, 3));
  expect(nextDay({ ...c, late: 1 }, 1440).badges).toEqual(badges.slice(0, 2));
});
