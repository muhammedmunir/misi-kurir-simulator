import { useGameStateStore } from "@/store/gamestate";
import { stopCharging, useCharging } from "@/vehicles/charge-session";
import { beforeEach, expect, it } from "vitest";

const game = useGameStateStore.getState;
const wang = (money: number) => useGameStateStore.setState((s) => ({ player: s.player && { ...s.player, money } }));

beforeEach(() => game().createNewGame("Ujian"));

it("baki yang dipaparkan cukup tidak ditolak kerana pecahan sen", () => {
  wang(0);
  for (let i = 0; i < 10; i++) game().addMoney(0.1);
  expect(game().player?.money).toBe(1);
  expect(game().spendMoney(1)).toBe(true);
  expect(game().player?.money).toBe(0);
});

it("cas yang tamat meninggalkan baki tepat ke sen", () => {
  wang(799.9987);
  useCharging.setState({ charging: true, spent: true });
  stopCharging();
  expect(game().player?.money).toBe(800);
});
