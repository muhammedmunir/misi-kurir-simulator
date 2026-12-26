import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IsiMinggu } from "./PanelMinggu";
import { mulaMinggu } from "./giliran";
import { mingguAktif } from "./minggu";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  useGameStateStore.getState().createNewGame("Ujian");
  useTutorial.setState({ mula: false, selesai: true });
});
afterEach(() => {
  mulaMinggu("", true);
  useGameStateStore.getState().resetGame();
  vi.unstubAllGlobals();
});

it.each(["jualan", "gotong", "pasar"])("panel %s dibuka tanpa kemajuan, dan mengikut hantaran", (jenis) => {
  mulaMinggu(`?acara=${jenis}`, false);
  const kini = mingguAktif();
  if (!kini) throw new Error("tiada acara");
  const bekas = document.createElement("div");
  const akar = createRoot(bekas);
  act(() => akar.render(<IsiMinggu kini={kini} />));
  expect(bekas.textContent).toMatch(jenis === "gotong" ? /Sumbangan anda: 0/ : /^.*0 /);
  act(() => useGameStateStore.getState().catatMinggu(4, true));
  expect(bekas.textContent).toMatch(/\b4\b/);
  expect(bekas.querySelectorAll("[data-siap]")).toHaveLength(jenis === "pasar" ? 1 : 0);
  act(() => akar.unmount());
});
