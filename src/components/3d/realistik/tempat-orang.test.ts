import { menerima } from "@/world/waktu-kerja";
import * as THREE from "three";
import { expect, it } from "vitest";
import { BIDAI_PENUH, BIT_BIDAI, Pembina } from "./bangunan/pembina";
import { type Tempat, WAKTU_KEDAI, berpenghuni, kesibukan, letakTempat } from "./tempat-orang";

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

it("orang pulang sebelum pintu gulung turun, dan kedai masih buka semasa serahan diterima", () => {
  const [buka, tutup] = WAKTU_KEDAI.biasa;
  const penjaga = (waktu: Tempat["waktu"]) => tempat("penjaga", 1).map((t) => ({ ...t, waktu }));
  expect(berpenghuni(penjaga("biasa"), tutup - 10, false)).toEqual([0]);
  expect(berpenghuni(penjaga("biasa"), tutup, false)).toEqual([]);
  expect(berpenghuni(penjaga("biasa"), buka - 1, false)).toEqual([]);
  expect(berpenghuni(penjaga("lewat"), tutup + 30, false)).toEqual([0]);
  expect(menerima("zone-delivery-1", tutup - 1)).toBe(true);
  expect(menerima("zone-delivery-1", tutup)).toBe(false);
});

it("pintu gulung tergulung pada atas dan bucu bawahnya sahaja yang turun", () => {
  const b = new Pembina(true);
  b.bidai([0, 3, 0], 4, 2.5, "biasa");
  const g = b.siap();
  const { position, cat } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    expect(cat.getW(i) & BIT_BIDAI).toBe(BIT_BIDAI);
    expect((cat.getX(i) / 255) * BIDAI_PENUH).toBeCloseTo(position.getY(i) < 2.97 ? 2.5 : 0, 1);
  }
});
