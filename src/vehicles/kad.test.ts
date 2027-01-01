import { readdirSync, statSync } from "node:fs";
import { expect, it } from "vitest";
import { VEHICLE_CATALOG } from "./catalog";

const FOLDER = "public/aset/kenderaan/kad";

it("setiap kenderaan ada gambar kadnya sendiri, tiada fail sesat", () => {
  expect(readdirSync(FOLDER).sort()).toEqual(VEHICLE_CATALOG.map(({ id }) => `${id}.webp`).sort());
});

// Gambar yang hanya mengandungi bayang pernah terbit: saiznya 2.6 KB, manakala kad sebenar melebihi 15 KB.
it.each(VEHICLE_CATALOG.map(({ id }) => id))("%s: gambar kad tidak kosong", (id) => {
  expect(statSync(`${FOLDER}/${id}.webp`).size).toBeGreaterThan(10_000);
});
