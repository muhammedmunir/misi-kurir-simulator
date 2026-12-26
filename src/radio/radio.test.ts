import { useGameStateStore } from "@/store/gamestate";
import { createSettings } from "@/store/settings";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dengarRadio, pilihStesen, radioNaik, useRadio } from "./radio";
import { STESEN } from "./stesen";

const main = vi.fn(() => Promise.resolve());
const jeda = vi.fn();
let el: HTMLAudioElement;
let henti: () => void;
const keadaan = () => useRadio.getState().keadaan;

vi.stubGlobal(
  "Audio",
  class {
    constructor() {
      el ??= Object.assign(document.createElement("audio"), { play: main, pause: jeda, load: vi.fn() });
      // biome-ignore lint/correctness/noConstructorReturn: satu elemen palsu untuk semua ujian
      return el;
    }
  },
);

beforeEach(() => {
  vi.useFakeTimers();
  useGameStateStore.setState({ settings: createSettings() });
  henti = dengarRadio();
});
afterEach(() => {
  pilihStesen(null);
  radioNaik(false);
  henti();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("berbunyi hanya di atas kenderaan, dan turun menghentikan muat turun", () => {
  pilihStesen("era");
  expect(main).not.toHaveBeenCalled();
  radioNaik(true);
  expect(main).toHaveBeenCalledOnce();
  expect(el.src).toBe(STESEN[0].url);
  el.dispatchEvent(new Event("playing"));
  expect(keadaan()).toBe("main");
  radioNaik(false);
  expect(el.hasAttribute("src")).toBe(false);
  expect(keadaan()).toBe("padam");
  radioNaik(true);
  expect(main).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("mks-radio")).toBe("era");
});

it("kelantangan mengikut Tetapan, dan bunyi yang ditutup menghentikan siaran", () => {
  radioNaik(true);
  pilihStesen("hitz");
  const { settings } = useGameStateStore.getState();
  useGameStateStore.setState({ settings: { ...settings, masterVolume: 0.5, musicVolume: 0.5 } });
  expect(el.volume).toBeCloseTo(0.25);
  expect(main).toHaveBeenCalledOnce();
  useGameStateStore.setState({ settings: { ...settings, soundEnabled: false } });
  expect(el.hasAttribute("src")).toBe(false);
});

it("stesen yang senyap dilaporkan gagal, tidak diulang sendiri, dan boleh ditekan semula", () => {
  radioNaik(true);
  pilihStesen("bfm");
  expect(keadaan()).toBe("sambung");
  vi.advanceTimersByTime(15_000);
  expect(keadaan()).toBe("gagal");
  useGameStateStore.setState({ settings: createSettings() });
  expect(main).toHaveBeenCalledOnce();
  pilihStesen("bfm");
  expect(main).toHaveBeenCalledTimes(2);
  expect(keadaan()).toBe("sambung");
});

it("setiap stesen unik dan memakai sambungan selamat", () => {
  expect(new Set(STESEN.map((s) => s.id)).size).toBe(STESEN.length);
  for (const s of STESEN) expect(s.url).toMatch(/^https:\/\//);
});
