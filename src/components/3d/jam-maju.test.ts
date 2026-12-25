import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { detikDunia, jamMaju, sudahTiba } from "./jam-maju";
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

it("kerja berkala terus berjalan apabila jam kanvas bermula semula daripada sifar", () => {
  expect(sudahTiba(600.4, 600, 0.5)).toBe(false);
  expect(sudahTiba(600.5, 600, 0.5)).toBe(true);
  expect(sudahTiba(0.02, 600, 0.5)).toBe(true);
  expect(sudahTiba(0, Number.NEGATIVE_INFINITY, 0.5)).toBe(true);
});

describe("detik jam dunia", () => {
  const tersembunyi = (ya: boolean) => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(ya);
    document.dispatchEvent(new Event("visibilitychange"));
  };
  const jalankan = (online: boolean, babak: () => void) => {
    vi.useFakeTimers();
    let jumlah = 0;
    const henti = detikDunia((saat) => {
      jumlah += saat;
    }, online);
    try {
      babak();
    } finally {
      henti();
      vi.useRealTimers();
    }
    return jumlah;
  };
  const tinggalkan = () => {
    vi.advanceTimersByTime(10_000);
    tersembunyi(true);
    vi.advanceTimersByTime(600_000);
    tersembunyi(false);
    vi.advanceTimersByTime(10_000);
  };

  it("solo berhenti semasa tab tersembunyi", () => {
    expect(jalankan(false, tinggalkan)).toBeCloseTo(20);
  });

  it("online mengejar seluruh masa yang berlalu", () => {
    expect(jalankan(true, tinggalkan)).toBeCloseTo(620);
  });

  it("jam yang berundur tidak mengundurkan hari", () => {
    for (const online of [false, true]) {
      const berundur = () => {
        const kini = vi.spyOn(performance, "now").mockReturnValue(performance.now() - 900_000);
        vi.advanceTimersByTime(500);
        kini.mockRestore();
      };
      expect(jalankan(online, berundur)).toBe(0);
    }
  });

  it("halaman yang dibekukan atau komputer yang tidur tidak melompatkan jam solo", () => {
    const beku = () => {
      vi.setSystemTime(Date.now());
      const asal = performance.now();
      const kini = vi.spyOn(performance, "now").mockReturnValue(asal + 900_000);
      vi.advanceTimersByTime(500);
      kini.mockRestore();
    };
    expect(jalankan(false, beku)).toBeLessThanOrEqual(5);
    expect(jalankan(true, beku)).toBeCloseTo(900);
  });
});
