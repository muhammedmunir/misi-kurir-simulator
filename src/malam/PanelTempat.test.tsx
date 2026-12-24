import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PanelTempat } from "./PanelTempat";
import { GERAI, useTempat } from "./tempat";

let root: Root;
let container: HTMLDivElement;
const game = () => useGameStateStore.getState();
const makan = () => [...container.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Makan"));
const buka = (i: number) => act(() => useTempat.setState({ buka: GERAI[i] }));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  game().createNewGame("Kurier Ujian");
  game().updatePlayer(() => ({ money: 50 }));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<PanelTempat />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useTempat.setState({ buka: null });
  game().resetGame();
  vi.unstubAllGlobals();
});

it("makan tidak dijual sekali lagi selagi kesannya belum boleh dipanjangkan", () => {
  buka(0);
  act(() => makan()?.click());
  expect(game().player?.money).toBe(44);
  act(() => useTempat.setState({ buka: null }));
  buka(1);
  expect(makan()?.disabled).toBe(true);
  expect(container.textContent).toContain("Anda kenyang");
  // Hari kerja seterusnya: makan memanjangkan kesan semula.
  act(() => useGameStateStore.setState((s) => ({ career: { ...s.career, day: s.career.day + 1 } })));
  expect(makan()?.disabled).toBe(false);
});
