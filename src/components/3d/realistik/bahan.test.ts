import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { muatTekstur, pengurus } from "./bahan";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Muat satu tekstur; `gagal` kali pertama pemuat memulangkan ralat. */
function muat(gagal: number) {
  vi.useFakeTimers();
  let cubaan = 0;
  vi.spyOn(THREE.ImageLoader.prototype, "load").mockImplementation((url, siap, _maju, ralat) => {
    const n = cubaan++;
    pengurus.itemStart(url);
    setTimeout(() => {
      if (n < gagal) ralat?.(new Event("error"));
      else siap?.({ width: 4, height: 4 } as HTMLImageElement);
      pengurus.itemEnd(url);
    }, 10);
    return {} as HTMLImageElement;
  });
  const siap = vi.fn();
  pengurus.onLoad = siap;
  return { t: muatTekstur("aset/tex/ujian.webp"), siap, cubaan: () => cubaan };
}

it("tekstur yang gagal sekali dimuat semula sebelum skrin pembuka selesai", () => {
  const { t, siap } = muat(1);
  vi.advanceTimersByTime(20);
  expect(t.version).toBe(0);
  expect(siap).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1_000);
  expect(t.version).toBeGreaterThan(0);
  expect(siap).toHaveBeenCalledTimes(1);
});

it("tekstur yang terus gagal tidak menahan permainan", () => {
  const { t, siap, cubaan } = muat(99);
  vi.advanceTimersByTime(10_000);
  expect(cubaan()).toBe(4);
  expect(t.version).toBe(0);
  expect(siap).toHaveBeenCalledTimes(1);
});
