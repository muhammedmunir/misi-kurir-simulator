import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { KEDAI_RUPA, kedaiRupaDi } from "@/world/kedai-rupa";
import { type Aabb, buildingObstacles } from "../../camera-collision";
import { blockPlacements } from "../../city-blocks";
import { buildingLayout } from "../../city-layout";
import { destinationHouses } from "../../kenney-building-model";
import type { Guna, Resipi, Saiz } from "./jenis";

export type Bangunan = {
  kunci: string;
  resipi: Resipi;
  saiz: Saiz;
  benih: number;
  x: number;
  z: number;
  rotY: number;
  dinding: string;
  aksen: string;
  nama: readonly string[];
  /** Indeks dalam `cameraObstacles()`; dipakai untuk memudarkan bangunan di hadapan pemain. */
  halangan: number;
  /** Kotak setempat yang memudar apabila berada antara kamera dan pemain, bagi benda tanpa kotak kamera. */
  legap?: Aabb;
};

const DINDING_RUMAH = ["#e6d9bd", "#d9b48f", "#b9c7b0", "#e9e4d8", "#c9d3d6", "#e3c98f", "#d7a792", "#a9bfc0"];
const AKSEN_RUMAH = ["#9c5a3c", "#7a3b2a", "#a86a48", "#5f4a3e", "#8b4a38"];
const DINDING_KEDAI = ["#d9c7a0", "#a9b8a0", "#d99a7c", "#e8c98f", "#9cc4bd", "#e3a58d", "#dcd3bd", "#8fa9bb"];
const AKSEN_KEDAI = ["#7c2a1f", "#2d5c66", "#2f6d62", "#8a3b2c", "#3d5f7d", "#4d6b3f", "#a0622a"];
const DINDING_MENARA = ["#c9c4b6", "#aeb6b8", "#d8cdb6", "#b7a893"];
const AKSEN_MENARA = ["#5c6f78", "#8a4b36", "#3f5a5e", "#7d7364"];

const GUNA: readonly Guna[] = ["kopi", "gunting", "runcit", "tutup", "klinik", "buku", "bengkel"];
const NAMA: Record<Guna, readonly string[]> = {
  runcit: ["KEDAI RUNCIT MAJU JAYA", "PASAR MINI SRI AMAN", "KEDAI RUNCIT HAJI DOLAH"],
  kopi: ["KOPITIAM SERI PAGI", "WARUNG KAK LONG", "RESTORAN NASI KANDAR AMIN"],
  klinik: ["KLINIK KELUARGA", "KLINIK GIGI SENYUM", "FARMASI SENTOSA"],
  tutup: ["STOR BINAAN JAYA", "PERABOT WARISAN", "KEDAI ELEKTRIK CAHAYA"],
  buku: ["KEDAI BUKU ILMU", "ALAT TULIS & FOTOKOPI", "KEDAI TELEFON HUBUNG"],
  gunting: ["KEDAI GUNTING MAJU", "TUKANG JAHIT SERI", "DOBI CERIA"],
  salun: [KEDAI_RUPA.gunting.nama.toUpperCase()],
  butik: [KEDAI_RUPA.butik.nama.toUpperCase()],
  bengkel: ["BENGKEL BASIKAL AMAN", "TAYAR & BATERI LIM", "BENGKEL MOTOR USAHA"],
};

const cincang = (x: number, z: number, n: number) => {
  const h = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + n * 37.719) * 43758.5453;
  return h - Math.floor(h);
};
const pilih = <T>(senarai: readonly T[], f: number): T => senarai[Math.floor(f * senarai.length) % senarai.length];

function kedai(w: number, h: number, f: number): Resipi {
  const mula = Math.floor(f * GUNA.length);
  const unit = Math.max(1, Math.round(w / 6.6));
  return {
    jenis: "kedai",
    guna: Array.from({ length: unit }, (_, i) => GUNA[(mula + i * 2) % GUNA.length]),
    tingkat: h > 12 ? 4 : h > 9 ? 3 : 2,
    gaya: (Math.floor(f * 97) % 3) as 0 | 1 | 2,
    lewat: true,
  };
}

function satu(
  resipi: Resipi,
  saiz: Saiz,
  tempat: { x: number; z: number; rotY: number },
  halangan: number,
  nama?: readonly string[],
): Bangunan {
  const f = (n: number) => cincang(tempat.x, tempat.z, n);
  const rumah = resipi.jenis === "teres" || resipi.jenis === "banglo";
  const menara = resipi.jenis === "pejabat" || resipi.jenis === "flat";
  const [dinding, aksen] = rumah
    ? [DINDING_RUMAH, AKSEN_RUMAH]
    : menara
      ? [DINDING_MENARA, AKSEN_MENARA]
      : [DINDING_KEDAI, AKSEN_KEDAI];
  const benih = 1 + Math.floor(f(5) * 2);
  const ukuran = [saiz.w, saiz.h, saiz.d].map((n) => n.toFixed(2)).join("x");
  return {
    kunci: `${JSON.stringify(resipi)}|${ukuran}|${benih}`,
    resipi,
    saiz,
    benih,
    ...tempat,
    dinding: pilih(dinding, f(1)),
    aksen: pilih(aksen, f(2)),
    nama: nama ?? (resipi.jenis === "kedai" ? resipi.guna.map((g, i) => pilih(NAMA[g], f(10 + i))) : []),
    halangan,
  };
}

/** Kilang alamat 3 dan kawasan industri disusun dalam `susun-industri.ts`. */
export const MODEL_BANGUNAN = /\/building-/;

/** Semua bangunan kit, dalam tapak dan ketinggian yang sama dengan kotak pelanggaran. */
export function susunBangunan(): Bangunan[] {
  const hasil: Bangunan[] = [];
  const lots = buildingLayout();
  lots.forEach((l, i) => {
    const saiz = { w: l.width, h: l.height, d: l.depth };
    const f = cincang(l.x, l.z, 3);
    const resipi: Resipi =
      l.height > 15 ? { jenis: "pejabat", gaya: (i % 4) as 0 | 1 | 2 | 3 } : kedai(l.width, l.height, f);
    hasil.push(
      satu(resipi, saiz, { x: l.x, z: l.z, rotY: 0 }, i, resipi.jenis === "pejabat" ? ["MENARA NIAGA"] : undefined),
    );
  });
  destinationHouses().forEach((a, i) => {
    if (a.kind === "industri") return;
    const saiz = { w: a.w, h: a.h, d: a.d };
    const k = (guna: Guna[], tingkat: number, gaya: 0 | 1 | 2): Resipi => ({ jenis: "kedai", guna, tingkat, gaya });
    const resipi: Resipi =
      a.kind === "rumah"
        ? { jenis: "teres", gaya: 0 }
        : a.kind === "flat"
          ? { jenis: "flat" }
          : a.kind === "bengkel"
            ? { jenis: "bengkel" }
            : a.kind === "klinik"
              ? k(["klinik"], 3, 1)
              : a.kind === "kafe"
                ? k(["kopi"], 2, a.x < 0 ? 1 : 2)
                : k(["runcit"], 2, a.x < 0 ? 1 : 0);
    hasil.push(satu(resipi, saiz, { x: a.x, z: a.z, rotY: 0 }, lots.length + i, a.sign ? [a.sign.toUpperCase()] : []));
  });
  let halangan = buildingObstacles().length;
  for (const p of blockPlacements()) {
    if (!p.solid || p.h < 2) continue;
    const indeks = halangan++;
    if (!MODEL_BANGUNAN.test(p.model)) continue;
    const saiz = { w: p.w, h: p.h, d: p.d };
    const f = cincang(p.x, p.z, 4);
    const lawat = kedaiRupaDi(p.x, p.z);
    const resipi: Resipi = lawat
      ? { jenis: "kedai", guna: [lawat === KEDAI_RUPA.butik ? "butik" : "salun"], tingkat: p.h > 9 ? 3 : 2, gaya: 1 }
      : p.model.includes("commercial")
        ? p.sign === "Kedai Runcit"
          ? { jenis: "kedai", guna: ["runcit"], tingkat: p.h > 9 ? 3 : 2, gaya: 2 }
          : kedai(p.w, p.h, f)
        : p.h < 7
          ? { jenis: "banglo" }
          : { jenis: "teres", gaya: Math.floor(f * 3) as 0 | 1 | 2 };
    hasil.push(satu(resipi, saiz, { x: p.x, z: p.z, rotY: p.rotY }, indeks));
  }
  return hasil.filter((b) => b.x !== WAREHOUSE.center.x || b.z !== WAREHOUSE.center.z);
}
