import { describe, expect, it } from "vitest";
import { MINIMAP_RANGE, barisTanah, julatPeta, tanpaTindih, unjur } from "./minimap-math";

describe("peta mini", () => {
  it("rapat semasa berjalan dan melebar mengikut laju, dengan had", () => {
    expect(julatPeta(true, 0, false)).toBeLessThan(julatPeta(false, 0, false));
    expect(julatPeta(false, 20, false)).toBeGreaterThan(julatPeta(false, 5, false));
    expect(julatPeta(false, 200, false)).toBe(MINIMAP_RANGE);
  });
  it("peta condong: jalan yang jauh mengecil, dan baris skrin sepadan dengan tanah yang sama", () => {
    const kam = { x: 75, y: 72, k: 2.2, condong: 1 };
    const lebar = (depan: number) => unjur(kam, { x: 10, y: -depan }).x - kam.x;
    expect(lebar(60)).toBeLessThan(lebar(0));
    for (const depan of [-10, 0, 25, 80]) {
      const { y } = unjur(kam, { x: 0, y: -depan });
      expect(barisTanah(kam, y).depan).toBeCloseTo(depan);
    }
    expect(unjur({ ...kam, condong: 0 }, { x: 10, y: -10 })).toMatchObject({ x: 97, y: 50 });
  });
  it("tanda yang bertindih: yang lebih penting menang", () => {
    const t = [
      { x: 0, y: 0, saiz: 10, id: "alamat" },
      { x: 6, y: 0, saiz: 10, id: "kedai" },
      { x: 20, y: 0, saiz: 10, id: "gudang" },
    ];
    expect(tanpaTindih(t).map((m) => m.id)).toEqual(["alamat", "gudang"]);
  });
});
