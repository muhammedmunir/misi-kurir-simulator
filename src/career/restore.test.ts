import { loadSaved } from "@/save/save-game";
import { buildSave } from "@/save/save-schema";
import { useGameStateStore as game } from "@/store/gamestate";
import { expect, it } from "vitest";
import { dailyMissions } from "./missions";
import { rank, roomGrade } from "./ranks";
import { restoreCareer } from "./restore";
it("pulihkan v1 tanpa ganjaran tambahan atau kehilangan misi", async () => {
  game.getState().createNewGame("Test");
  const save = buildSave(50);
  const missions = dailyMissions(2);
  missions[0].progress = 2;
  const old = { ...save, career: { day: 2, missions }, player: { ...save.player, level: 6, reputation: 50 } };
  const result = await loadSaved({ read: async () => old, write: async () => {}, clear: async () => {} });
  expect(result.ok).toBe(true);
  const { player, career } = game.getState();
  expect(rank(player)).toBe(3);
  expect(player?.money).toBe(old.player.money);
  expect(career.missions[0].progress).toBe(2);
  expect(career.weekly?.[0].progress).toBe(0);
});
it("jangan percaya nilai ganjaran tambahan daripada simpanan", () => {
  const c = restoreCareer(
    {
      day: 0,
      missions: dailyMissions(0),
      weekly: [{ kind: "delivered", progress: 3, target: 3, rewardMoney: 1e5, rewardXp: 1e5 }],
    },
    0,
    100,
  );
  expect(c.weekly?.[0]).toMatchObject({ target: 20, progress: 3, rewardMoney: 100 });
  expect(c.badges).toContain("100 serahan");
  expect(roomGrade(100, 3)).toBe("Kurier");
});
