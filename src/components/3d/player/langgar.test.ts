import { useOnlineWorld } from "@/lib/online-world";
import { createPlayer, useGameStateStore } from "@/store/gamestate";
import { beforeEach, expect, it } from "vitest";
import { langgar, lupaLanggar } from "./langgar";
import { playerMutable } from "./state";

const reputasi = () => useGameStateStore.getState().player?.reputation;

beforeEach(() => {
  lupaLanggar();
  useGameStateStore.setState({ player: { ...createPlayer("Ali"), money: 100, reputation: 50 } });
});

it("melanggar orang tetap dikira walaupun kenderaan baru sahaja terkena benda", () => {
  expect(langgar("benda", 14)).toBe("goyang");
  expect(reputasi()).toBe(50);
  expect(langgar("orang", 14)).toBe("goyang");
  expect(reputasi()).toBe(47);
  expect(useGameStateStore.getState().player?.money).toBe(90);
});

it("satu kemalangan dikira sekali", () => {
  langgar("orang", 14);
  langgar("orang", 14);
  langgar("benda", 14);
  expect(reputasi()).toBe(47);
  expect(playerMutable.jatuh).toBeNull();
});

it("dalam bilik online penunggang jatuh tanpa kos wang, reputasi atau keadaan kenderaan", () => {
  const { active } = useOnlineWorld.getState();
  useOnlineWorld.setState({ active: true });
  const sebelum = useGameStateStore.getState();
  expect(langgar("orang", 80)).toBe("jatuh");
  const selepas = useGameStateStore.getState();
  useOnlineWorld.setState({ active });
  expect(playerMutable.jatuh).not.toBeNull();
  expect(selepas.player).toEqual(sebelum.player);
  expect(selepas.vehicles).toEqual(sebelum.vehicles);
});
