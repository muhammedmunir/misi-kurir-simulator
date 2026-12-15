import { Color } from "three";
import { expect, it } from "vitest";
import { buildBicycle } from "./bicycle-geometry";
import { bicycleSetFor } from "./bicycle-motion";

it("kotak Mini sepadan dengan warna kurier dan duduk di atas rak, bukan di atas pelana", () => {
  const set = bicycleSetFor(true);
  const model = buildBicycle(set);
  try {
    if (!("crate" in model) || !model.crate) throw new Error("Kotak kurier Mini hilang");
    const { crate } = model;
    crate.computeBoundingBox();
    const bounds = crate.boundingBox;
    if (!bounds) throw new Error("Kotak kurier tiada sempadan");
    expect(bounds.min.y).toBeCloseTo(2 * set.radius + 0.035, 6);
    expect(bounds.max.z).toBeLessThan(set.seat.z - 0.085);
    const colors = crate.getAttribute("color");
    const actual = new Set<string>();
    const color = new Color();
    for (let i = 0; i < colors.count; i++) {
      actual.add(color.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i)).getHexString());
    }
    expect(actual).toEqual(new Set(["f59e0b", "1d3a8a"]));
  } finally {
    for (const geometry of Object.values(model)) geometry.dispose();
  }
});

it("model set penuh tidak menerima kotak Mini atau geometri roda baharu", () => {
  const model = buildBicycle(bicycleSetFor(false));
  try {
    expect(Object.keys(model)).toEqual(["frame", "fork", "wheel", "pedals"]);
    model.wheel.computeBoundingBox();
    expect(model.wheel.boundingBox?.max.x).toBeCloseTo(0.046, 6);
  } finally {
    for (const geometry of Object.values(model)) geometry.dispose();
  }
});
