/** Sudut bergambar: tiga mercu tanda bandar dengan tempat berdiri untuk mod foto. Hadapan setiap satu ialah +z. */
type Titik = { x: number; z: number };
/** Jarak dari tempat berdiri (m) yang masih dikira di sudut itu. */
export const JEJARI_SUDUT = 1.6;
export type IdSudut = "jam" | "huruf" | "mural";

export interface SudutFoto extends Titik {
  id: IdSudut;
  nama: string;
  /** Tempat kurier berdiri, membelakangkan mercu tanda. */
  berdiri: Titik;
  /** Bingkai pertama kamera; pemain masih bebas memusing dan zum. */
  bingkai: { zoom: number; pitch: number };
  /** Jarak kamera (m) yang masih melukisnya. */
  nampak: number;
  /** Bahagian pejal, setempat: lebar dan dalam (m). */
  pejal: { w: number; d: number };
}

export const SUDUT_FOTO: readonly SudutFoto[] = [
  {
    id: "jam",
    nama: "Menara Jam",
    x: 28,
    z: -11,
    berdiri: { x: 26.6, z: -7.2 },
    bingkai: { zoom: 1.5, pitch: -0.36 },
    nampak: 170,
    pejal: { w: 2.9, d: 2.9 },
  },
  {
    id: "huruf",
    nama: "Papan MISI KURIR",
    x: 23,
    z: 29.9,
    berdiri: { x: 23.3, z: 33 },
    bingkai: { zoom: 1.35, pitch: -0.16 },
    nampak: 110,
    pejal: { w: 10.2, d: 1.5 },
  },
  {
    id: "mural",
    nama: "Mural Kampung",
    x: 28.4,
    z: -90,
    berdiri: { x: 27.2, z: -87.6 },
    bingkai: { zoom: 1.15, pitch: -0.18 },
    nampak: 110,
    pejal: { w: 8.4, d: 0.5 },
  },
];
export const sudutIni = (id: IdSudut): SudutFoto => SUDUT_FOTO.find((s) => s.id === id) as SudutFoto;

/** Pelanggar dunia bagi bahagian yang pejal. */
export const pejalSudut = () =>
  SUDUT_FOTO.map(({ x, z, pejal: { w, d } }) => ({
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  }));

/** Sudut yang tempat berdirinya di bawah kaki kurier. */
export const sudutDi = (p: Titik): SudutFoto | undefined =>
  SUDUT_FOTO.find(({ berdiri }) => Math.hypot(berdiri.x - p.x, berdiri.z - p.z) < JEJARI_SUDUT);

const KUNCI = "mks-sudut-foto";
/** Sudut yang sudah dirakam pada peranti ini. */
export function sudutDirakam(): IdSudut[] {
  try {
    const r: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? "[]");
    return Array.isArray(r) ? SUDUT_FOTO.map((s) => s.id).filter((id) => r.includes(id)) : [];
  } catch {
    return [];
  }
}
export function catatSudut(id: IdSudut): void {
  try {
    localStorage.setItem(KUNCI, JSON.stringify([...new Set([...sudutDirakam(), id])]));
  } catch {
    // Storan disekat: gambar masih boleh dikongsi.
  }
}
