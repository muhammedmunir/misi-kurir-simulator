import { describe, expect, it } from "vitest";
import { followFraming } from "./camera-framing";

const width = (fov: number, aspect: number, horizontal: number, rise: number) =>
  2 * Math.hypot(horizontal, rise) * Math.tan((fov * Math.PI) / 360) * aspect;

describe("bingkai kamera", () => {
  it("mengekalkan jarak dan FOV mengikut laju dalam landskap", () => {
    expect(followFraming(1, 8, 2, 60)).toEqual({ fov: 60, distance: 8 });
    expect(followFraming(2, 10, 5, 72)).toEqual({ fov: 72, distance: 10 });
  });

  it.each([
    [8, 2],
    [4, 4],
    [10, 5],
    [13, 7],
    [15, 8],
  ])("memenuhi lebar dan had jarak potret untuk jarak %s dan beza tinggi %s", (distance, rise) => {
    const aspect = 393 / 851;
    const frame = followFraming(aspect, distance, rise, 60);
    expect(frame.fov).toBeLessThanOrEqual(80);
    expect(Math.hypot(frame.distance, rise)).toBeLessThanOrEqual(16);
    expect(width(frame.fov, aspect, frame.distance, rise)).toBeGreaterThanOrEqual(9);
  });

  it("tidak melompat apabila aspek menghampiri persegi", () => {
    const frame = followFraming(0.999, 8, 2, 60);
    expect(frame.fov).toBeCloseTo(60);
    expect(frame.distance).toBeCloseTo(8);
  });
});
