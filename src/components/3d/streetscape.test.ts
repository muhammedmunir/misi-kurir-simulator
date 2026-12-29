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
  "delivery-scooter",
])("perabot dan tanaman %s mempunyai warna dan normal", (kind) => {
  const { geometry, material } = streetscape(kind);
  const { position, normal, color, uv } = geometry.attributes;
  expect(color.count).toBe(position.count);
  expect(normal.count).toBe(position.count);
  expect(uv.count).toBe(position.count);
  expect(Array.from(color.array).every((n) => n > 0 && Number.isFinite(n))).toBe(true);
  expect((geometry.index?.count ?? position.count) / 3).toBeLessThan(400);
  expect(geometry.groups.length).toBe(0);
  geometry.dispose();
  material.dispose();
});

it.each(["tree-small", "tree-large", "tree-coconut"])("%s hanya mempunyai batang di pangkal", (kind) => {
  const { geometry, material } = streetscape(kind);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 1.5) expect(uv.getX(i)).toBe(0);
  }
  geometry.dispose();
  material.dispose();
});

it("kelapa jauh menggunakan satu kelompok dengan pelepah ringkas", () => {
  const { geometry, material } = streetscape("tree-coconut", true);
  expect(geometry.index?.count).toBe(102 * 3);
  expect(geometry.groups).toHaveLength(0);
  geometry.dispose();
  material.dispose();
});
