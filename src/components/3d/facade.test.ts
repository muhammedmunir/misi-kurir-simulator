import { expect, it } from "vitest";
import { facade } from "./facade";
it.each([
  "building-type-d",
  "building-type-m",
  "building-type-o",
  "building-type-r",
  "building-a",
  "building-b",
  "building-c",
  "building-d",
  "building-e",
  "building-f",
  "building-g",
  "building-h",
  "building-i",
  "building-j",
  "building-k",
  "building-l",
  "building-m",
  "building-n",
  "building-skyscraper-a",
  "building-skyscraper-b",
  "building-skyscraper-c",
  "building-skyscraper-d",
  "building-skyscraper-e",
])("%s satu kelompok dan di bawah 4000 segi tiga", (id) => {
  const { geometry, box, material } = facade(id);
  expect(geometry.groups).toHaveLength(0);
  expect((geometry.index?.count ?? geometry.attributes.position.count) / 3).toBeLessThanOrEqual(4000);
  expect(box.isEmpty()).toBe(false);
  expect(geometry.attributes.color.count).toBe(geometry.attributes.position.count);
  geometry.dispose();
  material.dispose();
});

it.each(["building-m", "building-skyscraper-d"])("kaca %s berbeza mengikut bilik", (id) => {
  const { geometry, material } = facade(id);
  const { uv, color } = geometry.attributes;
  const rooms = new Set<number>();
  const shades = new Set<number>();
  for (let i = 0; i < uv.count; i++) {
    if (Math.round(uv.getX(i)) !== 4) continue;
    rooms.add(Math.floor(uv.getY(i) / 2));
    shades.add(Math.round((100 * color.getX(i)) / color.getZ(i)));
  }
  expect(rooms.size).toBeGreaterThan(10);
  expect(shades.size).toBeGreaterThan(3);
  geometry.dispose();
  material.dispose();
});
