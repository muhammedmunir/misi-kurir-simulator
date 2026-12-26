import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { bolehPulih, tungguKonteks } from "./pulih-paparan";

let keadaan: DocumentVisibilityState = "visible";
const tukar = (k: DocumentVisibilityState) => {
  keadaan = k;
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => keadaan);
});
afterEach(() => {
  keadaan = "visible";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("kehilangan di latar atau sebaik kembali sentiasa dipulihkan", () => {
  tukar("hidden");
  expect(bolehPulih()).toBe(true);
  expect(bolehPulih()).toBe(true);
  tukar("visible");
  expect(bolehPulih(performance.now() + 1000)).toBe(true);
  expect(bolehPulih(performance.now() + 2000)).toBe(true);
});

it("kehilangan berulang di hadapan pemain sampai ke mesej ralat", () => {
  const kini = performance.now() + 1_000_000;
  expect(bolehPulih(kini)).toBe(true);
  expect(bolehPulih(kini + 30_000)).toBe(false);
  expect(bolehPulih(kini + 61_000)).toBe(true);
});

it("menunggu halaman kelihatan, kemudian proses grafik", () => {
  const selesai = vi.fn();
  let ada = false;
  keadaan = "hidden";
  const batal = tungguKonteks(selesai, () => ada);
  vi.advanceTimersByTime(60_000);
  expect(selesai).not.toHaveBeenCalled();
  tukar("visible");
  expect(selesai).not.toHaveBeenCalled();
  ada = true;
  vi.advanceTimersByTime(500);
  expect(selesai).toHaveBeenCalledExactlyOnceWith(true);
  batal();
});

it("berputus asa selepas beberapa cubaan, dan pembatal menghentikannya", () => {
  const selesai = vi.fn();
  tungguKonteks(selesai, () => false);
  vi.advanceTimersByTime(10_000);
  expect(selesai).toHaveBeenCalledExactlyOnceWith(false);
  const lain = vi.fn();
  tungguKonteks(lain, () => true)();
  vi.advanceTimersByTime(10_000);
  expect(lain).not.toHaveBeenCalled();
});
