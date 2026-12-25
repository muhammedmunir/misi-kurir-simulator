import { PETROL_PRICE_PER_L } from "@/vehicles/catalog";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { FACTORY_BODY, INDUSTRIAL_AREA, INDUSTRIAL_ZONES, industrialGateWalls } from "@/world/industrial";
import { buildingLayout } from "../../city-layout";
import { destinationHouses } from "../../kenney-building-model";
import { neighbourhoods } from "../../neighbourhood";
import type { Rect } from "../../world-collision";
import type { Resipi, Saiz } from "./jenis";
import type { Bangunan } from "./susun-bangunan";

type Tempat = { x: number; z: number; rotY?: number; dinding?: string; aksen?: string; nama?: readonly string[] };

const DINDING_KILANG = ["#b9a68c", "#e4e7e4", "#a5583f"];
const AKSEN_KILANG = ["#7c4a2b", "#2f6d8a", "#2f5c50"];
const DINDING_LOT = {
  gerai: "#e6d9bd",
  kedai: "#d9c08f",
  surau: "#efece1",
  taman: "#ffffff",
  padang: "#ffffff",
  parkir: "#ffffff",
};
const AKSEN_LOT = {
  gerai: "#a33327",
  kedai: "#7c4a2b",
  surau: "#2f5c50",
  taman: "#2f6d8a",
  padang: "#ffffff",
  parkir: "#2d5a7a",
};
const NAMA_LOT = {
  gerai: ["GERAI PAK MAT", "WARUNG TEPI JALAN"],
  kedai: ["KEDAI RUNCIT SELERA"],
  surau: ["SURAU AL-HIDAYAH"],
  taman: [],
  padang: [],
  parkir: [],
} as const;

/** Depot kontena di lot kosong sebelah barat Kilang Tekstil. */
const KONTENA = [
  { x: 193, z: -20 },
  { x: 207.5, z: -20 },
  { x: 193, z: -12 },
  { x: 207.5, z: -12 },
  { x: 200, z: -3 },
];

const rect = (x: number, z: number, w: number, d: number): Rect => ({
  minX: x - w / 2,
  maxX: x + w / 2,
  minZ: z - d / 2,
  maxZ: z + d / 2,
});

/** Kawasan industri, stesen dan lot pinggir bandar. Kedudukan dibaca daripada data dunia yang sama. */
export function susunIndustri(): Bangunan[] {
  const hasil: Bangunan[] = [];
  // Halangan negatif bermaksud tiada kotak kamera; pudarannya dikira sendiri jika ada `legap`.
  let tiada = -1;
  const letak = (
    resipi: Resipi,
    saiz: Saiz,
    { x, z, rotY = 0, dinding = "#ffffff", aksen = "#ffffff", nama = [] }: Tempat,
    { benih = 1, halangan = tiada--, legap = undefined as Bangunan["legap"] } = {},
  ) => {
    const kunci = `${JSON.stringify(resipi)}|${saiz.w}x${saiz.h}x${saiz.d}|${benih}`;
    hasil.push({ kunci, resipi, saiz, benih, x, z, rotY, dinding, aksen, nama, halangan, legap });
  };

  const alamat = destinationHouses();
  const awal = buildingLayout().length;
  alamat.forEach((a, i) => {
    if (a.kind !== "industri") return;
    const tempat = { x: a.x, z: a.z, dinding: "#a9b4b0", aksen: "#2d5c66", nama: a.sign ? [a.sign.toUpperCase()] : [] };
    letak({ jenis: "pusat" }, { w: a.w, h: a.h, d: a.d }, tempat, { benih: 21, halangan: awal + i });
  });

  const { width: w, height: h, depth: d } = FACTORY_BODY;
  INDUSTRIAL_ZONES.forEach(({ lot, name }, i) => {
    if (!lot) return;
    const tempat = {
      ...lot,
      rotY: Math.PI,
      dinding: DINDING_KILANG[i],
      aksen: AKSEN_KILANG[i],
      nama: [name.toUpperCase()],
    };
    const gaya = i as 0 | 1 | 2;
    letak({ jenis: "kilang", gaya }, { w, h, d }, tempat, { halangan: awal + alamat.length + i });
  });

  for (const { position } of FUEL_STATIONS) {
    const harga = `PETROL RM${PETROL_PRICE_PER_L.toFixed(2)}`;
    letak(
      { jenis: "stesen", bahagian: "pam" },
      { w: 14, h: 5.2, d: 12 },
      { ...position, nama: ["MINYAK BANDAR", harga] },
    );
    letak(
      { jenis: "stesen", bahagian: "kanopiMinyak" },
      { w: 11, h: 5, d: 7.5 },
      { ...position, nama: ["MINYAK BANDAR"] },
      { legap: { minX: -5.5, maxX: 5.5, minY: 4.3, maxY: 5.1, minZ: -3.75, maxZ: 3.75 } },
    );
    letak(
      { jenis: "stesen", bahagian: "kedaiMinyak" },
      { w: 8, h: 3.7, d: 4 },
      { ...position, dinding: "#e2d6bf", aksen: "#173e35", nama: ["KEDAI STESEN"] },
      { legap: { minX: -4.3, maxX: 4.3, minY: 0, maxY: 3.9, minZ: -11.2, maxZ: -6.7 } },
    );
  }
  for (const s of CHARGE_STATIONS) {
    const tempat = { ...s.position, rotY: facingRotation(s) };
    if (s.kind === "tukar") {
      letak(
        { jenis: "stesen", bahagian: "tukar" },
        { w: 10, h: 4.7, d: 8 },
        { ...tempat, nama: ["TUKAR BATERI", "8 SLOT SEDIA"] },
      );
      continue;
    }
    const nama = ["CAS KENDERAAN EV", s.name.replace("Stesen Cas ", "").toUpperCase()];
    letak({ jenis: "stesen", bahagian: "cas" }, { w: 8, h: 4.7, d: 10 }, { ...tempat, nama });
    letak(
      { jenis: "stesen", bahagian: "kanopiCas" },
      { w: 7.4, h: 4.9, d: 6.4 },
      { ...tempat },
      { legap: { minX: -3.7, maxX: 3.7, minY: 4.2, maxY: 4.9, minZ: -4.6, maxZ: 1.8 } },
    );
  }

  const bilang: Record<string, number> = {};
  for (const [x, z, rupa] of neighbourhoods) {
    const n = bilang[rupa] ?? 0;
    bilang[rupa] = n + 1;
    const nama = NAMA_LOT[rupa][n];
    letak(
      { jenis: "lot", rupa },
      { w: 25, h: 4, d: 24 },
      { x, z, dinding: DINDING_LOT[rupa], aksen: AKSEN_LOT[rupa], nama: nama ? [nama] : [] },
    );
  }

  const { minX, maxX, minZ, maxZ } = INDUSTRIAL_AREA;
  const pagar = (x0: number, z0: number, x1: number, z1: number, rotY: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      letak({ jenis: "pagar" }, { w: 6, h: 2.5, d: 0.2 }, { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, rotY });
    }
  };
  const barat = minX - 1.5;
  for (const [a, b] of industrialGateWalls()) pagar(barat, a, barat, b, -Math.PI / 2);
  pagar(barat, minZ, maxX, minZ, Math.PI);
  pagar(barat, maxZ, maxX, maxZ, 0);
  pagar(maxX, minZ, maxX, maxZ, Math.PI / 2);
  KONTENA.forEach((k, i) => letak({ jenis: "timbunan" }, { w: 12.6, h: 7.9, d: 2.5 }, k, { benih: 3 + (i % 3) }));
  return hasil;
}

/** Perabot pejal yang tidak wujud dalam dunia asal: halaman kilang, kontena dan mesin tiket. */
export function perabotIndustri(): Rect[] {
  const hasil: Rect[] = KONTENA.map(({ x, z }) => rect(x, z, 13, 2.7));
  const depan = FACTORY_BODY.depth / 2;
  INDUSTRIAL_ZONES.forEach(({ lot }, gaya) => {
    if (lot)
      // Kilang menghadap −z, jadi kedudukan setempat diterbalikkan.
      for (const [x, z, w, d] of [
        [0.6, 0.55, 8, 1.1],
        [8.82, 2, 2, 2],
        [8.9, 3.6, 3.7, 0.3],
        [-8.4, 1.6, 1.8, 1.2],
        [-9.4, 1.1, 1, 1.4],
        // Dua dok sisi Gudang Sejuk Timur.
        ...(gaya === 1
          ? [
              [-6.6, 0.45, 3.5, 0.95],
              [5.9, 0.45, 3.5, 0.95],
            ]
          : []),
      ])
        hasil.push(rect(lot.x - x, lot.z - depan - z, w, d));
  });
  for (const [x, z, rupa] of neighbourhoods) {
    if (rupa === "parkir") hasil.push(rect(x + 7.4, z + 9.5, 0.7, 0.8));
    // Jongkang-jongkit dan dua bangku; buaian dan gelongsor sudah ada dalam lotObstacles().
    if (rupa === "taman") {
      hasil.push(rect(x, z + 3, 0.7, 3));
      for (const dx of [-6.2, 6.4]) hasil.push(rect(x + dx, z + 4.32, 1.6, 0.45));
    }
    if (rupa === "gerai") hasil.push(rect(x - 3.9, z + 1.6, 1.1, 1.1), rect(x + 3.9, z + 0.2, 1.1, 1.1));
  }
  return hasil;
}
