import { describe, expect, it } from "vitest";
import { type Resipi, binaBangunan } from "./bangunan/jenis";
import { binaLapangan } from "./bangunan/lapangan";

const LOT = ["gerai", "kedai", "surau", "taman", "padang", "parkir"] as const;
const RESIPI: Resipi[] = [
  { jenis: "teres", gaya: 1 },
  { jenis: "banglo" },
  { jenis: "kedai", guna: ["kopi", "runcit"], tingkat: 2, gaya: 0 },
  { jenis: "kedai", guna: ["tutup", "bengkel"], tingkat: 3, gaya: 1 },
  { jenis: "kedai", guna: ["buku", "gunting"], tingkat: 3, gaya: 2 },
  { jenis: "flat" },
  { jenis: "pejabat", gaya: 2 },
  { jenis: "bengkel" },
  { jenis: "kilang", gaya: 1 },
  ...LOT.map((rupa) => ({ jenis: "lot", rupa }) as const),
];
const rosak = (g: ReturnType<typeof binaLapangan>) => {
  const n = g.attributes.normal;
  let kosong = 0;
  for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.4) kosong++;
  return [
    ...Object.entries(g.attributes).flatMap(([nama, a]) =>
      (a.array as Float32Array).every(Number.isFinite) ? [] : [nama],
    ),
    ...(kosong ? [`${kosong} bucu tanpa arah cahaya`] : []),
  ];
};

describe("geometri kit bangunan", () => {
  it.each(RESIPI)("%o tiada bucu rosak dari dekat dan jauh", (resipi) => {
    for (const dekat of [false, true])
      expect(rosak(binaBangunan(resipi, { w: 14, h: 8, d: 12 }, 7, dekat).geometri)).toEqual([]);
  });

  it.each(["badminton", "bola", "kebun", "taman"] as const)("lapangan %s tiada bucu rosak", (jenis) => {
    for (const benih of [1, 7, 23])
      for (const dekat of [false, true])
        expect(rosak(binaLapangan({ jenis, x: 0, z: 0, w: 12, d: 8, putar: false }, benih, dekat))).toEqual([]);
  });
});
