import { afterEach, describe, expect, it } from "vitest";
import { type Aabb, viewBlockers } from "./camera-collision";
import { pandangan, tetapkanPandangan } from "./pandangan";

const kotak = (minX: number, maxX: number, minZ: number, maxZ: number): Aabb => ({
  minX,
  maxX,
  minY: 0,
  maxY: 6,
  minZ,
  maxZ,
});
const eye = { x: 0, y: 1, z: 0 };
const cam = { x: 0, y: 2.3, z: -4.7 };

describe("viewBlockers: tiada titik buta di sebelah kamera", () => {
  it("dinding di antara pemain dan kamera", () => {
    expect(viewBlockers(eye, cam, [kotak(-5, 5, -3, -2)])).toEqual([0]);
  });

  it("dinding rapat di kiri atau kanan kamera turut dikira", () => {
    expect(viewBlockers(eye, cam, [kotak(0.4, 6, -4, -1.5), kotak(-6, -0.4, -4, -1.5)])).toEqual([0, 1]);
  });

  it("dinding di tepi pemain, di hadapannya atau jauh ke sisi kekal pejal", () => {
    expect(viewBlockers(eye, cam, [kotak(0.9, 6, -1, 5), kotak(-5, 5, 1, 4), kotak(2, 8, -6, 6)])).toEqual([]);
  });
});

describe("pandangan pokok", () => {
  afterEach(() => tetapkanPandangan());

  it("hidup hanya semasa kamera mengikuti pemain", () => {
    tetapkanPandangan({ x: 3, y: 1, z: -2 });
    expect(pandangan.value.toArray()).toEqual([3, 1, -2, 1]);
    tetapkanPandangan();
    expect(pandangan.value.w).toBe(0);
  });
});
