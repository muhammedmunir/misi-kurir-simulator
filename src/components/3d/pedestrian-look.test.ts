import { describe, expect, it } from "vitest";
import { SHIRT_ATLAS } from "./courier-look-mesh";
import { LOOK_MODEL_COUNT, SHIRT_SHIFTS, pedestrianLook } from "./pedestrian-look";

describe("pedestrian-look", () => {
  it("enam rupa: 2 model × 3 warna", () => {
    expect(LOOK_MODEL_COUNT).toBe(2);
    expect(SHIRT_SHIFTS).toHaveLength(3);
    const models = [0, 1, 2, 3, 4, 5].map((look) => pedestrianLook(look).modelIndex);
    expect(models).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it("warna baju mengikut sel atlas: biru 1:1, hijau 9:2, merah 15:2", () => {
    const [biru, hijau, merah] = SHIRT_SHIFTS;
    expect(biru).toEqual([(SHIRT_ATLAS.biru[0] - 9) / 16, (SHIRT_ATLAS.biru[1] - 2) / 4]);
    expect(hijau).toEqual([0, 0]);
    expect(merah).toEqual([(SHIRT_ATLAS.merah[0] - 9) / 16, 0]);
    for (const look of [0, 1]) expect(pedestrianLook(look).shirtShift).toEqual(biru);
    for (const look of [2, 3]) expect(pedestrianLook(look).shirtShift).toEqual(hijau);
    for (const look of [4, 5]) expect(pedestrianLook(look).shirtShift).toEqual(merah);
  });

  it("rupa di luar julat atau rosak tidak melimpah ke warna lain", () => {
    expect(pedestrianLook(6)).toEqual(pedestrianLook(0));
    expect(pedestrianLook(-1)).toEqual(pedestrianLook(1));
    expect(pedestrianLook(Number.NaN)).toEqual(pedestrianLook(0));
    for (const look of [7, 13, 101, 2.9]) {
      const result = pedestrianLook(look);
      expect(result.modelIndex).toBeGreaterThanOrEqual(0);
      expect(result.modelIndex).toBeLessThan(LOOK_MODEL_COUNT);
      expect(SHIRT_SHIFTS).toContain(result.shirtShift);
    }
  });
});
