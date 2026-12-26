import { ACARA } from "@/acara/acara";
import type { Musim } from "@/world/musim";
import { describe, expect, it } from "vitest";
import { barangAcaraGeometry } from "./PlayerController";

describe("barang acara di tangan kurier", () => {
  // `mergeGeometries` memulangkan null tanpa melontar apabila satu bahagian tidak sepadan.
  it.each(Object.keys(ACARA) as Musim[])("%s mempunyai bentuk bersaiz parsel", (musim) => {
    const g = barangAcaraGeometry(musim);
    expect(g).not.toBeNull();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox ?? {};
    expect((max?.x ?? 0) - (min?.x ?? 0)).toBeGreaterThan(0.3);
    expect((max?.x ?? 9) - (min?.x ?? 0)).toBeLessThan(0.5);
    expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
  });
});
