import { TIANG_PINTU, WAREHOUSE } from "@/warehouse/warehouse-logic";
import { expect, it } from "vitest";
import type { Langkah } from "./langkah";
import { elakPeta, keLorong, keliling } from "./panduan";
import { DI, HILANG, gerakkan, pemanduBaharu } from "./pemandu";

const l = (nombor: number, sasaran?: Langkah["sasaran"]): Langkah => ({
  nombor,
  teks: `langkah ${nombor}`,
  bantu: "",
  sasaran,
});
function jalan(d: ReturnType<typeof pemanduBaharu>, langkah: Langkah, kurier: { x: number; z: number }, saat: number) {
  const jejak: { x: number; z: number }[] = [];
  for (let t = 0; t < saat; t += 1 / 60) {
    gerakkan(d, langkah, { ...kurier, kaki: true }, null, 1 / 60);
    jejak.push({ x: d.x, z: d.z });
  }
  return jejak;
}

it("menyambut di pintu, memimpin ke meja, kemudian ke basikal tanpa menembusi dinding atau tiang", () => {
  const d = pemanduBaharu();
  jalan(d, l(1), { x: 19, z: 10 }, 1);
  expect(d.isyarat).toBe("lambai");
  expect(d.s).toBeCloseTo(DI.pintu);
  const jejak = [...jalan(d, l(2, "meja"), { x: 20, z: 18 }, 8), ...jalan(d, l(4, "kenderaan"), { x: 20, z: 13 }, 12)];
  expect(d.s).toBeCloseTo(DI.kenderaan, 1);
  const pintuZ = WAREHOUSE.center.z - WAREHOUSE.depth / 2;
  for (const p of jejak.filter((q) => Math.abs(q.z - pintuZ) < 0.4))
    for (const t of TIANG_PINTU) expect(Math.abs(p.x - (WAREHOUSE.center.x + t))).toBeGreaterThan(0.35);
});

it("menunggu dan memanggil kurier yang tertinggal", () => {
  const d = pemanduBaharu();
  jalan(d, l(2, "meja"), { x: 19, z: 4 }, 3);
  expect(d.s).toBeGreaterThan(DI.meja + 3);
  expect(d.isyarat).toBe("lambai");
});

it("hilang apabila kurier jauh dan menunggu di pintu apabila dia pulang", () => {
  const d = pemanduBaharu();
  jalan(d, l(4, "kenderaan"), { x: 20, z: 9 }, 8);
  jalan(d, l(7), { x: 20 + HILANG + 5, z: 9 }, 0.1);
  expect(d.tampak).toBe(false);
  jalan(d, l(8, "jalan"), { x: 20, z: -8 }, 0.1);
  expect(d).toMatchObject({ tampak: true });
  expect(d.s).toBeCloseTo(DI.pintu);
});

it("jejak jalan berada di lorong kiri, termasuk di selekoh", () => {
  // Menuju +z: kiri ialah +x. Kemudian menuju +x: kiri ialah −z.
  const t = keLorong(
    [
      { x: 0, z: 0 },
      { x: 0, z: 40 },
      { x: 40, z: 40 },
    ],
    3,
  );
  expect(t).toEqual([
    { x: 3, z: 0 },
    { x: 3, z: 37 },
    { x: 40, z: 37 },
  ]);
});

it("jejak ke pintu gudang mengelilingi dinding, bukan menembusinya", () => {
  const dinding = { kiri: 10, kanan: 30, depan: 13, belakang: 27 };
  for (const p of [
    { x: 36, z: 18 },
    { x: 3, z: 25 },
    { x: 22, z: 32 },
    { x: 30.6, z: 15 },
  ]) {
    const t = [p, ...keliling(p), { x: 20, z: 13 }];
    for (let i = 1; i < t.length; i++)
      for (let s = 0; s < 1; s += 0.02) {
        const x = t[i - 1].x + (t[i].x - t[i - 1].x) * s;
        const z = t[i - 1].z + (t[i].z - t[i - 1].z) * s;
        const dalam = x > dinding.kiri && x < dinding.kanan && z > dinding.depan && z < dinding.belakang;
        expect(dalam).toBe(false);
      }
  }
  for (const p of [
    { x: 12, z: 10 },
    { x: 17.3, z: 12.6 },
    { x: 20, z: 13.1 },
  ])
    expect(keliling(p)).toEqual([]);
});

it("belon Abang Din tidak menutup peta kecil dan kekal di dalam skrin, di telefon dan di komputer", () => {
  const tepi = { kiri: 96, kanan: 12 };
  const telefon = { left: 48, right: 196, top: 70, bottom: 168 };
  const komputer = { left: 1080, right: 1260, top: 500, bottom: 690 };
  const b = { w: 260, h: 90 };
  expect(elakPeta({ ...b, kiri: 100, atas: 80 }, telefon, 851, tepi)).toBe(204);
  expect(elakPeta({ ...b, kiri: 100, atas: 200 }, telefon, 851, tepi)).toBe(100);
  expect(elakPeta({ ...b, kiri: 500, atas: 80 }, komputer, 1280, tepi)).toBe(500);
  expect(elakPeta({ ...b, kiri: 1000, atas: 480 }, komputer, 1280, tepi)).toBe(812);
});
