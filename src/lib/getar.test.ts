import { ambilPesananUjian } from "@/delivery/makanan.ujian";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dengarGetaran, getar } from "./getar";

const vibrate = vi.fn();
const sentuh = (matches: boolean) => vi.stubGlobal("matchMedia", () => ({ matches }));
beforeEach(() => {
  vibrate.mockClear();
  // Pilihan getaran diingati pada peranti merentas permainan baharu.
  localStorage.clear();
  useGameStateStore.getState().updateSetting("getaran", true);
  vi.stubGlobal("navigator", { ...navigator, vibrate });
  sentuh(true);
  useGameStateStore.getState().createNewGame("Getar");
});
afterEach(() => {
  vi.unstubAllGlobals();
  useDeliveryStore.getState().reset();
  useGameStateStore.getState().resetGame();
});

it("bergetar pada skrin sentuh sahaja, dan boleh dimatikan", () => {
  getar("jatuh");
  expect(vibrate).toHaveBeenCalledWith([90, 50, 140]);
  sentuh(false);
  getar("jatuh");
  sentuh(true);
  useGameStateStore.getState().updateSetting("getaran", false);
  getar("jatuh");
  expect(vibrate).toHaveBeenCalledTimes(1);
});

it("serahan makanan bergetar sekali walaupun manifest terus ditutup", () => {
  const henti = dengarGetaran();
  ambilPesananUjian();
  henti();
  expect(vibrate.mock.calls).toEqual([[[25, 60, 25]]]);
});
