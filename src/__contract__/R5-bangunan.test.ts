import { readFileSync } from "node:fs";
import { cameraObstacles } from "@/components/3d/camera-collision";
import { blockPlacements } from "@/components/3d/city-blocks";
import { buildingLayout } from "@/components/3d/city-layout";
import { destinationHouses } from "@/components/3d/kenney-building-model";
import { binaGudang } from "@/components/3d/realistik/bangunan/gudang";
import { binaBangunan } from "@/components/3d/realistik/bangunan/jenis";
/**
 * Kontrak Pelan R5: kit bangunan rupa baharu melukis dunia yang sama. Setiap bangunan duduk tepat pada kotak
 * pelanggaran asal, tiada bahagian setinggi orang yang terkeluar daripada tapak, dan bilangan segi tiga terhad.
 * Ditulis oleh perancang.
 */
import { binaLapangan } from "@/components/3d/realistik/bangunan/lapangan";
import { MODEL_BANGUNAN, susunBangunan } from "@/components/3d/realistik/bangunan/susun-bangunan";
import { lapangan } from "@/components/3d/realistik/peta-tanah";
import { PLAYER_RADIUS } from "@/components/3d/world-collision";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { TIANG_JEJARI, TIANG_PINTU, WAREHOUSE } from "@/warehouse/warehouse-logic";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";

const semua = susunBangunan();
const susunan = [...new Map(semua.map((b) => [b.kunci, b])).values()];

/** Jarak terjauh dari pusat pada x dan z bagi bucu di antara dua ketinggian. */
function julat(g: BufferGeometry, bawah: number, atas: number) {
  const p = g.attributes.position;
  let [x, z] = [0, 0];
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < bawah || p.getY(i) > atas) continue;
    x = Math.max(x, Math.abs(p.getX(i)));
    z = Math.max(z, Math.abs(p.getZ(i)));
  }
  return { x, z };
}

describe("bangunan pada kotak pelanggaran yang sama", () => {
  it("setiap menara, alamat (kecuali kilang), rumah dan kedai blok dilukis sekali sahaja", () => {
    const blok = blockPlacements().filter((p) => p.solid && p.h >= 2 && MODEL_BANGUNAN.test(p.model)).length;
    const alamat = destinationHouses().filter((a) => a.kind !== "industri").length;
    expect(semua).toHaveLength(buildingLayout().length + alamat + blok);
    expect(new Set(semua.map((b) => b.halangan)).size).toBe(semua.length);
  });

  it("indeks pelutsinaran menunjuk kepada kotak bangunan itu sendiri", () => {
    const kotak = cameraObstacles();
    for (const { halangan, x, z, rotY, saiz } of semua) {
      const k = kotak[halangan];
      const pusing = Math.abs(Math.round(rotY / (Math.PI / 2))) % 2 === 1;
      expect((k.minX + k.maxX) / 2).toBeCloseTo(x, 5);
      expect((k.minZ + k.maxZ) / 2).toBeCloseTo(z, 5);
      expect(k.maxX - k.minX).toBeCloseTo(pusing ? saiz.d : saiz.w, 5);
      expect(k.maxZ - k.minZ).toBeCloseTo(pusing ? saiz.w : saiz.d, 5);
      expect(k.maxY).toBeCloseTo(saiz.h, 5);
    }
  });

  it("alamat bernama menunjukkan nama zonnya", () => {
    const nama = semua.flatMap((b) => b.nama);
    for (const a of destinationHouses())
      if (a.sign && a.kind !== "industri") expect(nama).toContain(a.sign.toUpperCase());
  });
});

describe("geometri setiap susunan", () => {
  it.each(susunan.map((b) => [b.kunci, b] as const))("%s", (_, { resipi, saiz, benih }) => {
    for (const dekat of [true, false]) {
      const { geometri } = binaBangunan(resipi, saiz, benih, dekat);
      const p = geometri.attributes.position;
      expect((p.array as Float32Array).every(Number.isFinite)).toBe(true);
      expect((geometri.index?.count ?? p.count) / 3).toBeLessThan(dekat ? 45000 : 14000);
      const rendah = julat(geometri, 0, 2.4);
      expect(rendah.x, "terkeluar di sisi").toBeLessThanOrEqual(saiz.w / 2 + 0.6);
      expect(rendah.z, "terkeluar di hadapan atau belakang").toBeLessThanOrEqual(saiz.d / 2 + 0.6);
      const tinggi = julat(geometri, 2.4, 100);
      expect(tinggi.x).toBeLessThanOrEqual(saiz.w / 2 + 1.4);
      expect(tinggi.z).toBeLessThanOrEqual(saiz.d / 2 + 1.4);
      const kotak = geometri.boundingBox;
      expect(kotak?.min.y).toBeGreaterThanOrEqual(-0.2);
      expect(kotak?.max.y).toBeLessThanOrEqual(saiz.h + 2.6);
      expect(kotak?.max.y).toBeGreaterThan(saiz.h * 0.85);
      geometri.dispose();
    }
  });
});

describe("gudang", () => {
  const g = binaGudang();
  it("bukaan pintu kekal kosong dari lantai hingga 3.3 m, kecuali empat tiang rendah penahan kenderaan", () => {
    expect(TIANG_PINTU).toHaveLength(4);
    for (let i = 1; i < TIANG_PINTU.length; i++)
      expect(TIANG_PINTU[i] - TIANG_PINTU[i - 1] - TIANG_JEJARI * 2).toBeGreaterThan(PLAYER_RADIUS * 2 + 0.4);
    for (const [nama, geometri] of Object.entries(g)) {
      if (nama === "isi") continue;
      const p = geometri.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const diPintu = Math.abs(p.getX(i)) < WAREHOUSE.doorWidth / 2 - 0.2 && p.getZ(i) < -WAREHOUSE.depth / 2 + 1;
        const tiang =
          p.getY(i) < 1.1 &&
          TIANG_PINTU.some((x) => Math.hypot(p.getX(i) - x, p.getZ(i) + WAREHOUSE.depth / 2) < TIANG_JEJARI + 0.07);
        if (diPintu && !tiang) expect(p.getY(i), nama).toBeGreaterThan(3.3);
      }
    }
  });

  it("lorong tengah dari pintu ke meja isihan kosong", () => {
    const p = g.isi.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getX(i)) < 2.5 && p.getZ(i) < 1.7 && p.getY(i) < 3) expect(p.getY(i)).toBeLessThan(0.1);
  });
});

describe("lapangan di tanah kosong", () => {
  const petak = lapangan().map((l) => ({ ...l, hx: (l.putar ? l.d : l.w) / 2, hz: (l.putar ? l.w : l.d) / 2 }));

  it("tidak menyentuh bangunan, pintu serahan, jalan atau satu sama lain", () => {
    expect(petak.length).toBeGreaterThan(10);
    for (const [i, a] of petak.entries()) {
      for (const o of cameraObstacles())
        expect(
          a.x + a.hx > o.minX && a.x - a.hx < o.maxX && a.z + a.hz > o.minZ && a.z - a.hz < o.maxZ,
          `${a.jenis} ${a.x},${a.z}`,
        ).toBe(false);
      for (const { position: q } of DELIVERY_ZONES)
        expect(Math.abs(q.x - a.x) < a.hx + 2 && Math.abs(q.z - a.z) < a.hz + 2).toBe(false);
      const pusat = (v: number) => Math.floor(v / 40) * 40 + 20;
      expect(Math.abs(a.x - pusat(a.x)) + a.hx).toBeLessThanOrEqual(12);
      expect(Math.abs(a.z - pusat(a.z)) + a.hz).toBeLessThanOrEqual(12);
      for (const c of petak.slice(i + 1))
        expect(Math.abs(a.x - c.x) < a.hx + c.hx && Math.abs(a.z - c.z) < a.hz + c.hz).toBe(false);
    }
  });

  it("setiap lapangan ringan", () => {
    // Daun penuh hanya dilukis dalam 24 m (13 m di telefon), jadi paling banyak satu dua petak serentak.
    for (const [i, l] of lapangan().entries())
      for (const [dekat, had] of [
        [false, 8000],
        [true, 26000],
      ] as const)
        expect((binaLapangan(l, i * 71 + 9, dekat).index?.count ?? Number.NaN) / 3, l.jenis).toBeLessThan(had);
  });
});

it("shader bangunan tidak memakai flat: ANGLE pada D3D11 menjadi separuh laju", () => {
  const sumber = readFileSync("src/components/3d/realistik/bangunan/bahan-bangunan.ts", "utf8");
  expect(sumber).not.toMatch(/\bflat\s+(varying|in|out)\b/);
});
