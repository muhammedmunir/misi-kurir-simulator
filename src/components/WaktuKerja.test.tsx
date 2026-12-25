import { restoreWorld } from "@/components/3d/player/world-state";
import { setMapOpen } from "@/lib/profile-panel";
import { useTamat } from "@/malam/tamat";
import { useGameStateStore } from "@/store/gamestate";
import { TUTUP } from "@/world/waktu-kerja";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TamatKerja } from "./WaktuKerja";

let root: Root;
let container: HTMLDivElement;
const game = () => useGameStateStore.getState();
const dialog = () => container.querySelector("dialog");
const tunggu = () => act(() => vi.advanceTimersByTime(250));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  game().createNewGame("Kurier Ujian");
  useGameStateStore.setState((s) => ({
    worldMinutes: TUTUP,
    career: { ...s.career, day: 3, today: 7, earned: 84.5 },
  }));
  restoreWorld({ pos: { x: 0, z: 0 }, onFoot: true, motor: { x: 3, z: 0, heading: 0 } });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<TamatKerja halang={false} />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  setMapOpen(false);
  useTamat.setState({ ringkasan: null });
  game().resetGame();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tamat = () => act(() => useTamat.setState({ ringkasan: { disimpan: 0, hilang: 0, denda: 0, amaran: false } }));

it("ringkasan menunggu peta ditutup, jadi Escape pada peta tidak membuangnya", () => {
  setMapOpen(true);
  tamat();
  tunggu();
  expect(dialog()).toBeNull();
  act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(useTamat.getState().ringkasan).not.toBeNull();
  setMapOpen(false);
  tunggu();
  expect(dialog()).not.toBeNull();
  act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(dialog()).toBeNull();
});

it("ringkasan yang dibiarkan terbuka kekal pada hari yang sama selepas 8 pagi", () => {
  tamat();
  tunggu();
  const semak = () => {
    expect(dialog()?.querySelector("h2")?.textContent).toBe("Kerja hari 4 selesai");
    expect(dialog()?.textContent).toContain("RM84.50");
    expect(dialog()?.textContent).toContain("Parsel dihantar7");
  };
  semak();
  act(() => game().advanceWorldClock(5 * 60));
  semak();
  act(() => game().advanceWorldClock(6 * 60 + 30));
  expect(game().worldMinutes).toBe(8 * 60 + 30);
  semak();
});

it("ajakan sokongan muncul sekali selepas hari yang baik, dan boleh ditolak tanpa menutup ringkasan", () => {
  localStorage.removeItem("mks-sokongan");
  vi.stubEnv("VITE_SOKONGAN_URL", "https://contoh.test/sokong");
  const ajakan = () => container.querySelector(".ajak-sokong");
  tamat();
  tunggu();
  expect(ajakan()?.querySelector("a")?.getAttribute("href")).toBe("https://contoh.test/sokong");
  act(() => ajakan()?.querySelector("button")?.click());
  expect(ajakan()).toBeNull();
  expect(dialog()).not.toBeNull();
  act(() => useTamat.setState({ ringkasan: null }));
  tamat();
  tunggu();
  expect(dialog()).not.toBeNull();
  expect(ajakan()).toBeNull();
  vi.unstubAllEnvs();
  localStorage.removeItem("mks-sokongan");
});
