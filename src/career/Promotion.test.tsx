import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Promotion } from "./Promotion";
import { nextStep } from "./ranks";

let akar: Root;
let hos: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  hos = document.createElement("div");
  akar = createRoot(hos);
  useGameStateStore.getState().createNewGame("Pangkat");
});
afterEach(() => {
  act(() => akar.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const naik = (level: number, reputation: number) =>
  act(() => useGameStateStore.setState((s) => ({ player: s.player && { ...s.player, level, xp: 0, reputation } })));

it("menunggu notis lain, kemudian dipaparkan selama masa penuhnya", () => {
  act(() => akar.render(<Promotion tunggu />));
  naik(4, 20);
  act(() => vi.advanceTimersByTime(20_000));
  expect(hos.textContent).toBe("");
  act(() => akar.render(<Promotion tunggu={false} />));
  expect(hos.textContent).toContain("Naik pangkat · Kurier Kanan");
  act(() => vi.advanceTimersByTime(6000));
  expect(hos.textContent).not.toBe("");
  act(() => vi.advanceTimersByTime(300));
  expect(hos.textContent).toBe("");
});

it("menyebut hanya syarat yang belum cukup", () => {
  naik(6, 20);
  const p = useGameStateStore.getState().player;
  if (!p) throw new Error("tiada pemain");
  expect(nextStep(p)).toBe("Ketua Pasukan · Baki 25 mata reputasi");
  expect(nextStep({ ...p, level: 5, xp: 0 })).toMatch(/^Ketua Pasukan · Baki \d+ XP dan 25 mata reputasi$/);
});
