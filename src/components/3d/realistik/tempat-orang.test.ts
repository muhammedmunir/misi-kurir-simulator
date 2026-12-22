import * as THREE from "three";
import { expect, it } from "vitest";
import { Pembina } from "./bangunan/pembina";
import { type Tempat, berpenghuni, kesibukan, letakTempat } from "./tempat-orang";

const tempat = (jenis: Tempat["jenis"], n: number): Tempat[] =>
  Array.from({ length: n }, (_, i) => ({ jenis, x: i, y: 0, z: 0, arah: 0 }));

it("kerusi penuh pada waktu makan dan kosong lewat malam", () => {
  expect(kesibukan(13 * 60)).toBeGreaterThan(kesibukan(16 * 60));
  expect(kesibukan(2 * 60)).toBe(0);
  const kerusi = tempat("duduk", 200);
  expect(berpenghuni(kerusi, 13 * 60, false).length).toBeGreaterThan(100);
  expect(berpenghuni(kerusi, 23 * 60, false)).toEqual([]);
});

it("kerusi tanpa bumbung kosong semasa hujan, penjaga kekal", () => {
  expect(berpenghuni(tempat("duduk-luar", 40), 13 * 60, true)).toEqual([]);
  expect(berpenghuni(tempat("penjaga", 3), 13 * 60, true)).toEqual([0, 1, 2]);
});

it("tempat mengikut putaran bahagian dan bangunan", () => {
  const b = new Pembina(false);
  b.dalam(2, 0, 0, Math.PI / 2, () => b.orang("duduk", 0, 0.3, 1));
  const t = letakTempat(b.tempat[0], new THREE.Matrix4().makeTranslation(10, 0, 5));
  expect([t.x, t.y, t.z].map((v) => Math.round(v * 100) / 100)).toEqual([13, 0.3, 5]);
  expect(t.arah).toBeCloseTo(Math.PI / 2);
});
