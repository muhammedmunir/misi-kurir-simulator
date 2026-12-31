/** Peta bandar daripada data dunia yang sama dengan adegan 3D. Koordinat lukisan ialah meter dunia (x, z). */
import { cameraObstacles } from "@/components/3d/camera-collision";
import { ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { LUKISAN, type NamaIkon } from "@/components/Ikon";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_AREA, INDUSTRIAL_ROAD_WIDTH } from "@/world/industrial";
import { JALAN } from "./laluan";

/** Kawasan yang dilukis; di luarnya hanya warna tanah. */
export const SEMPADAN = { x: -190, z: -190, w: 500, d: 380 } as const;

export const WARNA = {
  tanah: "#cfdcc6",
  blok: "#e8ebe4",
  sungai: "#9cc9e2",
  industri: "#dcdcdc",
  tepiJalan: "#b9bdb6",
  jalan: "#ffffff",
  garis: "#c2c2c2",
  bangunan: "#c3c7c0",
  gudang: "#6fcf9f",
} as const;

type Warna = Record<keyof typeof WARNA, string>;

/** Peta mini di atas dunia 3D yang cerah: tanah gelap dan jalan terang, seperti skrin navigasi kereta. */
export const WARNA_MINI: Warna = {
  tanah: "#26332c",
  blok: "#2f373a",
  sungai: "#2d6b8d",
  industri: "#343739",
  tepiJalan: "#1b2022",
  jalan: "#c3c9ca",
  garis: "#c3c9ca",
  bangunan: "#3b4447",
  gudang: "#3f8f69",
};

const lebar = (v: { ax: string; v: number; a: number }) =>
  v.a >= WORLD_RING || v.v > WORLD_RING ? INDUSTRIAL_ROAD_WIDTH : ROAD_WIDTH;

const bangunan = () =>
  cameraObstacles().filter((b) => b.maxX - b.minX > 3 && b.maxZ - b.minZ > 3 && b.maxY - b.minY > 2.5);

export function lukisBandar(ctx: CanvasRenderingContext2D, WARNA_PETA: Warna = WARNA): void {
  const kotak = (x: number, z: number, w: number, d: number, warna: string) => {
    ctx.fillStyle = warna;
    ctx.fillRect(x, z, w, d);
  };
  kotak(-1000, -1000, 2000, 2000, WARNA_PETA.tanah);
  const tepi = WORLD_RING + ROAD_WIDTH / 2;
  kotak(-tepi, -tepi, tepi * 2, tepi * 2, WARNA_PETA.blok);
  kotak(176, -1000, 25, 2000, WARNA_PETA.sungai);
  const { minX, maxX, minZ, maxZ } = INDUSTRIAL_AREA;
  // Kawasan industri bermula di tebing timur sungai.
  kotak(Math.max(minX, 201), minZ, maxX - Math.max(minX, 201), maxZ - minZ, WARNA_PETA.industri);

  for (const [tambah, warna] of [
    [3, WARNA_PETA.tepiJalan],
    [0, WARNA_PETA.jalan],
  ] as const) {
    ctx.strokeStyle = warna;
    ctx.lineCap = "square";
    for (const j of JALAN) {
      ctx.lineWidth = lebar(j) + tambah - (j.a >= WORLD_RING ? 4 : 0);
      garis(ctx, j);
    }
  }
  ctx.strokeStyle = WARNA_PETA.garis;
  ctx.lineWidth = 0.7;
  ctx.lineCap = "butt";
  ctx.setLineDash([5, 7]);
  for (const j of JALAN) garis(ctx, j);
  ctx.setLineDash([]);

  for (const b of bangunan()) kotak(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ, WARNA_PETA.bangunan);
  const { center, width, depth } = WAREHOUSE;
  kotak(center.x - width / 2, center.z - depth / 2, width, depth, WARNA_PETA.gudang);
}

function garis(ctx: CanvasRenderingContext2D, j: (typeof JALAN)[number]) {
  ctx.beginPath();
  if (j.ax === "x") {
    ctx.moveTo(j.a, j.v);
    ctx.lineTo(j.b, j.v);
  } else {
    ctx.moveTo(j.v, j.a);
    ctx.lineTo(j.v, j.b);
  }
  ctx.stroke();
}

let salinan: HTMLCanvasElement | undefined;
/** Salinan raster untuk peta mini, 3 px semeter; dilukis sekali. */
export function gambarBandar(): HTMLCanvasElement {
  if (salinan) return salinan;
  salinan = document.createElement("canvas");
  salinan.width = SEMPADAN.w * 3;
  salinan.height = SEMPADAN.d * 3;
  const ctx = salinan.getContext("2d");
  if (ctx) {
    ctx.setTransform(3, 0, 0, 3, -SEMPADAN.x * 3, -SEMPADAN.z * 3);
    lukisBandar(ctx, WARNA_MINI);
  }
  return salinan;
}

/** Laluan ambar bertepi gelap; `titik` sudah dalam piksel skrin. */
export function lukisLaluan(ctx: CanvasRenderingContext2D, titik: readonly { x: number; y: number }[], tebal: number) {
  if (titik.length < 2) return;
  ctx.beginPath();
  titik.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#151515";
  ctx.lineWidth = tebal + 3;
  ctx.stroke();
  ctx.strokeStyle = "#ffc21a";
  ctx.lineWidth = tebal;
  ctx.stroke();
}

const laluanIkon = new Map<NamaIkon, Path2D>();
/** Piktogram antara muka yang sama, di atas cakera. */
export function lukisIkon(
  ctx: CanvasRenderingContext2D,
  nama: NamaIkon,
  x: number,
  y: number,
  saiz: number,
  latar: string,
  warna: string,
) {
  let p = laluanIkon.get(nama);
  if (!p) {
    p = new Path2D(LUKISAN[nama]);
    laluanIkon.set(nama, p);
  }
  ctx.fillStyle = latar;
  ctx.strokeStyle = "#151515";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, saiz / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const s = (saiz * 0.62) / 24;
  ctx.save();
  ctx.translate(x - 12 * s, y - 12 * s);
  ctx.scale(s, s);
  ctx.fillStyle = warna;
  ctx.fill(p, "evenodd");
  ctx.restore();
}

/** Pemain lain: anak panah kecil berwarna yang menghadap arah perjalanannya. */
export function lukisKawan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arah: number,
  warna: string,
  skala = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(arah);
  ctx.scale(skala, skala);
  ctx.fillStyle = warna;
  ctx.strokeStyle = "#151515";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(7, 7);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Anak panah pemain; `arah` 0 = ke atas skrin. */
export function lukisPemain(ctx: CanvasRenderingContext2D, x: number, y: number, arah: number, skala = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(arah);
  ctx.scale(skala, skala);
  ctx.fillStyle = "#1f49b6";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7.5, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7.5, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
