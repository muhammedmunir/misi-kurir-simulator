/** Papan iklan tepi jalan. Kandungannya ciri permainan sebenar, dan satu ruang yang ditawarkan kepada penaja. */
export interface PapanIklan {
  x: number;
  z: number;
  /** Papan bermuka dua, disengetkan supaya dibaca oleh pemandu dari kedua-dua hala. */
  rotY: number;
  tajuk: string;
  ayat: string;
  latar: string;
  tinta: string;
}

export const LEBAR_PAPAN = 5;
export const TINGGI_PAPAN = 2.5;
/** Tepi bawah papan: lebih tinggi daripada penunggang. */
export const KAKI_PAPAN = 2.5;
export const JARAK_TIANG = 1.7;
const SEPARUH_TIANG = 0.13;

export const PAPAN_IKLAN: readonly PapanIklan[] = [
  {
    x: -140,
    z: 70.4,
    rotY: Math.PI / 3,
    tajuk: "LUMBA RISALAH",
    ayat: "Lima peti surat, satu basikal, laluan baharu setiap hari",
    latar: "#f4c430",
    tinta: "#1d2326",
  },
  {
    x: -140,
    z: -129.6,
    rotY: Math.PI / 3,
    tajuk: "LAPAR WAKTU MALAM?",
    ayat: "Gerai menghantar dari 7 malam hingga 1 pagi",
    latar: "#8f2a1c",
    tinta: "#f7e7bd",
  },
  {
    x: 140,
    z: -129.6,
    rotY: -Math.PI / 3,
    tajuk: "RUANG INI UNTUK KEDAI ANDA",
    ayat: "Tulis kepada kami melalui Maklum balas di menu",
    latar: "#17473f",
    tinta: "#f3dfae",
  },
];

/** Tiang sahaja yang pejal; papan berada di atas kepala. */
export const tiangPapan = () =>
  PAPAN_IKLAN.flatMap(({ x, z, rotY }) =>
    [-JARAK_TIANG, JARAK_TIANG].map((s) => {
      const px = x + s * Math.cos(rotY);
      const pz = z - s * Math.sin(rotY);
      return {
        minX: px - SEPARUH_TIANG,
        maxX: px + SEPARUH_TIANG,
        minZ: pz - SEPARUH_TIANG,
        maxZ: pz + SEPARUH_TIANG,
      };
    }),
  );
