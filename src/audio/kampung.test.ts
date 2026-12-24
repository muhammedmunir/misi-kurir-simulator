import { describe, expect, it } from "vitest";
import { kuatJarak, kuatKokok } from "./kampung";

describe("bunyi kampung", () => {
  it("ayam berkokok hanya pada waktu pagi dan reda sebelum tengah hari", () => {
    expect(kuatKokok(8 * 60)).toBeGreaterThan(0.4);
    expect(kuatKokok(6 * 60)).toBeGreaterThan(kuatKokok(9 * 60));
    for (const jam of [0, 4, 10, 13, 20, 23]) expect(kuatKokok(jam * 60)).toBe(0);
    expect(kuatKokok(1440 + 8 * 60)).toBe(kuatKokok(8 * 60));
  });

  it("sungai penuh di tebing, senyap di luar jarak dengar", () => {
    expect(kuatJarak(-3, 48)).toBe(1);
    expect(kuatJarak(24, 48)).toBeCloseTo(0.25);
    expect(kuatJarak(48, 48)).toBe(0);
    expect(kuatJarak(300, 48)).toBe(0);
  });
});
