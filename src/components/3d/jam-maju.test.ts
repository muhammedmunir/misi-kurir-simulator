import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { jamMaju } from "./jam-maju";
import { selDiKeliling } from "./realistik/rumput";

afterEach(() => vi.restoreAllMocks());

describe("jam bingkai", () => {
  it("tidak memberi tempoh negatif apabila jam berundur, dan kembali normal selepas itu", () => {
    const kini = vi.spyOn(performance, "now").mockReturnValue(1000);
    const clock = new THREE.Clock();
    jamMaju(clock);
    clock.start();
    kini.mockReturnValue(1016);
    expect(clock.getDelta()).toBeCloseTo(0.016);
    kini.mockReturnValue(2);
    expect(clock.getDelta()).toBe(0);
    kini.mockReturnValue(18);
    expect(clock.getDelta()).toBeCloseTo(0.016);
  });
});

describe("petak rumput di keliling kamera", () => {
  it("tiada petak apabila kamera berada pada kedudukan yang mustahil", () => {
    for (const v of [Number.NaN, Number.POSITIVE_INFINITY, 1e17, -1e17]) {
      expect(selDiKeliling(v, 0)).toBeNull();
      expect(selDiKeliling(0, v)).toBeNull();
    }
    expect(selDiKeliling(12, -30)).toEqual([expect.any(Number), expect.any(Number)]);
  });
});
