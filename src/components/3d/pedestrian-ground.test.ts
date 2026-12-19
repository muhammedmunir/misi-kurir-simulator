import { describe, expect, it } from "vitest";
import { SIDEWALK_Y, groundHeight, lateralToRoad } from "./pedestrian-ground";

describe("pedestrian-ground", () => {
  it("kaki lima pada garis 5.2 m berada di aras 0.12 m", () => {
    expect(lateralToRoad(5.2, 10)).toBeCloseTo(5.2, 9);
    expect(groundHeight(5.2, 10)).toBeCloseTo(SIDEWALK_Y, 9);
    expect(groundHeight(10, 5.2)).toBeCloseTo(SIDEWALK_Y, 9);
    expect(groundHeight(125.2, -70)).toBeCloseTo(SIDEWALK_Y, 9);
  });

  it("jalan dan kaki lima luar bandar (lingkar 160 m) di aras 0", () => {
    expect(groundHeight(0, 0)).toBe(0);
    expect(groundHeight(3.9, 20)).toBe(0);
    expect(groundHeight(4.8, 20)).toBe(0);
    // (164, 20): jalan lingkar x = 160 → sisi 4 m, atas jalan.
    expect(groundHeight(164, 20)).toBe(0);
    // (165.2, 20): kaki lima lingkar x = 160 → aras kaki lima.
    expect(groundHeight(165.2, 20)).toBeCloseTo(SIDEWALK_Y, 9);
  });

  it("turun beransur dari kaki lima ke jalan semasa melintas", () => {
    expect(groundHeight(4.9, 10)).toBeCloseTo(0.03, 9);
    expect(groundHeight(5.0, 10)).toBeCloseTo(0.06, 9);
    expect(groundHeight(5.1, 10)).toBeCloseTo(0.09, 9);
    // Tiada nilai di atas aras kaki lima atau di bawah aras jalan.
    expect(groundHeight(20, 20)).toBe(SIDEWALK_Y);
    expect(groundHeight(5.3, 5.3)).toBe(SIDEWALK_Y);
    expect(groundHeight(-4.9, 10)).toBeCloseTo(0.03, 9);
  });
});
