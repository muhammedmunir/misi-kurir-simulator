/** Kad hasil sehari kerja sebagai gambar label parsel. Dilukis dalam pelayar; tiada apa-apa dihantar ke pelayan. */
import { useFoto } from "@/store/foto";
import { gambarUtama } from "@/world/musim";
import { assetUrl } from "./asset-url";
import { kod39 } from "./kod39";
import { formatRinggit } from "./utils";

export interface Hasil {
  nama: string;
  hari: number;
  pendapatan: number;
  parsel: number;
  pangkat: string;
}

/** Isi satu kad: hasil sehari kerja, atau keputusan cabaran. */
export interface Kad {
  tajuk: string;
  kiri: readonly [label: string, nilai: string];
  kanan: readonly [label: string, nilai: string];
  nama: string;
  bawah: string;
  /** Teks kod bar. */
  kod: string;
  /** Alamat gambar; tanpanya gambar utama musim dipakai. */
  foto?: string;
  fail: string;
}

const LEBAR = 1080;
const TINGGI = 1350;
const TEPI = 56;
const FOTO = { x: TEPI, y: 210, l: LEBAR - TEPI * 2, t: 520 };
const DAKWAT = "#151515";
const KUNING = "#ffc21a";
const CETAK = '"Barlow Condensed", "Arial Narrow", sans-serif';
const BIASA = '"Barlow Semi Condensed", Arial, sans-serif';

function muatGambar(src: string): Promise<HTMLImageElement | null> {
  return new Promise((siap) => {
    const g = new Image();
    g.onload = () => siap(g);
    g.onerror = () => siap(null);
    g.src = src;
  });
}

/** Alamat laman tanpa protokol, supaya kad tetap betul jika domain bertukar. */
export const alamatLaman = () => {
  const { host, pathname } = new URL(import.meta.env.BASE_URL, location.href);
  return `${host}${pathname}`.replace(/\/$/, "");
};

/** Besar fon yang memuatkan `teks` dalam `had` piksel. */
function muat(c: CanvasRenderingContext2D, teks: string, saiz: number, had: number, fon: string) {
  c.font = `800 ${saiz}px ${fon}`;
  const lebar = c.measureText(teks).width;
  if (lebar > had) c.font = `800 ${Math.floor((saiz * had) / lebar)}px ${fon}`;
}

const kadHasil = (h: Hasil): Kad => ({
  tajuk: `HARI ${h.hari}`,
  kiri: ["Pendapatan", formatRinggit(h.pendapatan)],
  kanan: ["Parsel", String(h.parsel)],
  nama: h.nama,
  bawah: h.pangkat,
  kod: `MKS-HARI-${h.hari}`,
  foto: useFoto.getState().terakhir,
  fail: `hasil-hari-${h.hari}.jpg`,
});

export const lukisKad = (c: CanvasRenderingContext2D, h: Hasil, foto: CanvasImageSource | null, nisbah = 1) =>
  lukis(c, kadHasil(h), foto, nisbah);

function lukis(c: CanvasRenderingContext2D, k: Kad, foto: CanvasImageSource | null, nisbah: number) {
  const teks = (t: string, x: number, y: number, fon: string, warna = DAKWAT, rata: CanvasTextAlign = "left") => {
    c.font = fon;
    c.fillStyle = warna;
    c.textAlign = rata;
    c.fillText(t, x, y);
  };
  c.fillStyle = "#fff";
  c.fillRect(0, 0, LEBAR, TINGGI);
  c.fillStyle = KUNING;
  c.fillRect(0, 0, LEBAR, 168);
  teks("MISI KURIR", TEPI, 122, `800 104px ${CETAK}`);
  teks(k.tajuk, LEBAR - TEPI, 116, `800 76px ${CETAK}`, DAKWAT, "right");

  c.fillStyle = "#d2d2d2";
  c.fillRect(FOTO.x, FOTO.y, FOTO.l, FOTO.t);
  if (foto) {
    // Isi bingkai penuh: potong bahagian tepi yang lebih.
    const bingkai = FOTO.l / FOTO.t;
    const l = nisbah > bingkai ? FOTO.t * nisbah : FOTO.l;
    const t = nisbah > bingkai ? FOTO.t : FOTO.l / nisbah;
    c.save();
    c.beginPath();
    c.rect(FOTO.x, FOTO.y, FOTO.l, FOTO.t);
    c.clip();
    c.drawImage(foto, FOTO.x + (FOTO.l - l) / 2, FOTO.y + (FOTO.t - t) / 2, l, t);
    c.restore();
  }

  teks(k.kiri[0], TEPI, 800, `500 38px ${BIASA}`, "#555");
  muat(c, k.kiri[1], 176, 600, CETAK);
  teks(k.kiri[1], TEPI - 4, 950, c.font);
  teks(k.kanan[0], LEBAR - TEPI, 800, `500 38px ${BIASA}`, "#555", "right");
  teks(k.kanan[1], LEBAR - TEPI, 950, `800 176px ${CETAK}`, DAKWAT, "right");

  c.strokeStyle = DAKWAT;
  c.lineWidth = 5;
  c.setLineDash([22, 14]);
  c.beginPath();
  c.moveTo(TEPI, 1000);
  c.lineTo(LEBAR - TEPI, 1000);
  c.stroke();
  c.setLineDash([]);

  muat(c, k.nama, 72, LEBAR - TEPI * 2, BIASA);
  teks(k.nama, TEPI, 1086, c.font);
  teks(k.bawah, TEPI, 1136, `500 38px ${BIASA}`, "#555");

  const kod = kod39(k.kod);
  c.save();
  c.translate(TEPI, 1180);
  c.scale((LEBAR - TEPI * 2) / kod.lebar, 78);
  c.fillStyle = DAKWAT;
  c.fill(new Path2D(kod.d));
  c.restore();
  teks(`Main percuma: ${alamatLaman()}`, TEPI, 1310, `600 34px ${BIASA}`);
}

export const buatKad = (h: Hasil): Promise<File | null> => failKad(kadHasil(h));

export async function failKad(k: Kad): Promise<File | null> {
  const kanvas = document.createElement("canvas");
  kanvas.width = LEBAR;
  kanvas.height = TINGGI;
  const c = kanvas.getContext("2d");
  if (!c) return null;
  const [foto] = await Promise.all([
    muatGambar(k.foto ?? assetUrl(gambarUtama())),
    ...[`800 104px ${CETAK}`, `500 38px ${BIASA}`, `600 34px ${BIASA}`].map((f) =>
      document.fonts?.load(f).catch(() => []),
    ),
  ]);
  lukis(c, k, foto, foto ? foto.naturalWidth / foto.naturalHeight : 1);
  const blob = await new Promise<Blob | null>((siap) => kanvas.toBlob(siap, "image/jpeg", 0.9));
  return blob && new File([blob], k.fail, { type: "image/jpeg" });
}

export const teksHasil = (h: Hasil): string =>
  `Hari ${h.hari} dalam Misi Kurir: ${h.parsel} parsel, ${formatRinggit(h.pendapatan)}`;

/** Menu kongsi telefon jika ada; jika tidak, gambar dimuat turun. */
export async function kongsiFail(fail: File, text: string): Promise<"dikongsi" | "disimpan" | "batal"> {
  const data = { files: [fail], text };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return "dikongsi";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "batal";
    }
  }
  const url = URL.createObjectURL(fail);
  const a = document.createElement("a");
  a.href = url;
  a.download = fail.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "disimpan";
}
