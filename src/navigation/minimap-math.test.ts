import { describe, expect, it } from "vitest";
import { MINIMAP_RANGE, julatPeta, tanpaTindih } from "./minimap-math";

describe("peta mini", () => {
  it("rapat semasa berjalan dan melebar mengikut laju, dengan had", () => {
    expect(julatPeta(true, 0, false)).toBeLessThan(julatPeta(false, 0, false));
    expect(julatPeta(false, 20, false)).toBeGreaterThan(julatPeta(false, 5, false));
    expect(julatPeta(false, 200, false)).toBe(MINIMAP_RANGE);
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
