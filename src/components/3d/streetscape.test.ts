import { expect, it } from "vitest";
import { streetscape } from "./streetscape";
it.each([
  "tree-small",
  "tree-large",
  "tree-coconut",
  "electricity-pole",
  "road-sign-street",
  "dumpster",
  "light-square",
])("perabot dan tanaman %s mempunyai warna dan normal", (kind) => {
  const { geometry, material } = streetscape(kind);
  const { position, normal, color, uv } = geometry.attributes;
  expect(color.count).toBe(position.count);
  expect(normal.count).toBe(position.count);
  expect(uv.count).toBe(position.count);
  expect(Array.from(color.array).every((n) => n > 0 && Number.isFinite(n))).toBe(true);
  expect(position.count / 3).toBeLessThan(400);
  expect(geometry.groups.length).toBe(0);
  geometry.dispose();
  material.dispose();
});
