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
  expect(geometry.attributes.position.count / 3).toBeLessThanOrEqual(4000);
  expect(box.isEmpty()).toBe(false);
  expect(geometry.attributes.color.count).toBe(geometry.attributes.position.count);
  geometry.dispose();
  material.dispose();
});
