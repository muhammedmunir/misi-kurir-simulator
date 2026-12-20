import { expect, it } from "vitest";
import { bakeShade, grainNormals } from "./finishes";
import { block, chrome, glass, merge, tyre } from "./vehicle-parts";
it("normal plaster berkala dan hampir unit", () => {
  const { data, width, height } = grainNormals.image;
  expect(width).toBe(64);
  expect(height).toBe(64);
  if (!(data instanceof Uint8Array)) throw new Error("Peta normal mesti menyimpan saluran 8 bit");
  let error = 0;
  for (let i = 0; i < data.length; i += 4) {
    const length = Math.hypot(data[i] - 128, data[i + 1] - 128, data[i + 2] - 128);
    error = Math.max(error, Math.abs(127 - length));
  }
  expect(error).toBeLessThan(2);
});
it("logam lebih licin daripada getah, kaca bukan logam dan tapak lebih gelap", () => {
  const g = bakeShade(merge([chrome, tyre, glass].map((c) => block([0, 0.5, 0], [1, 1, 1], c))), true);
  const { coating, color, position } = g.attributes;
  const n = position.count / 3;
  expect(coating.count).toBe(position.count);
  expect(coating.getX(0)).toBeLessThan(coating.getX(n));
  expect(coating.getY(0)).toBeGreaterThan(0.7);
  expect(coating.getY(2 * n)).toBe(0);
  expect(color.getX(0)).toBeGreaterThan(color.getX(2));
  g.dispose();
});
