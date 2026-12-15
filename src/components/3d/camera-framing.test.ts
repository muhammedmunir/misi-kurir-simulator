import { describe, expect, it } from "vitest";
import { followFraming, handoverAim } from "./camera-framing";

describe("ruang syot serah terima", () => {
  it("meletakkan penerima di titik tengah ruang di atas lembaran potret", () => {
    const aim = handoverAim(412, 915, { left: 0, top: 430, right: 412, bottom: 915 });
    expect(aim.x).toBe(0);
    expect(((1 - aim.y) * 915) / 2).toBeCloseTo(215);
  });

  it.each([
    [823, 309, 453, 815],
    [1280, 720, 816, 1256],
  ])("meletakkan penerima di tengah ruang kiri pada viewport %s×%s", (width, height, left, right) => {
    const aim = handoverAim(width, height, { left, top: 20, right, bottom: height });
    expect(((1 + aim.x) * width) / 2).toBeCloseTo(left / 2);
    expect(aim.y).toBe(0);
  });

  it("memusatkan syot apabila panel belum muncul", () => {
    expect(handoverAim(412, 915, null)).toEqual({ x: 0, y: 0 });
  });
});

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
