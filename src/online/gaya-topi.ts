/** Gaya topi keledar yang dipakai pemain: `warna-corak-visor`. "asal" ialah cat asal setiap jenis topi. */
export const WARNA_TOPI = ["asal", "merah", "biru", "hijau", "jingga", "putih", "hitam", "emas"] as const;
export const CORAK_TOPI = [
  "polos",
  "jalur",
  "petak",
  "songket",
  "bunga",
  "salji",
  "hujan",
  "bulan",
  "ketupat",
  "gemilang",
  "hati",
  "plum",
  "manik",
  "kolam",
  "cop",
] as const;
export const VISOR_TOPI = ["asal", "jernih", "biru", "emas"] as const;

export type GayaTopi = Readonly<{
  warna: (typeof WARNA_TOPI)[number];
  corak: (typeof CORAK_TOPI)[number];
  visor: (typeof VISOR_TOPI)[number];
}>;

export const kodTopi = ({ warna, corak, visor }: GayaTopi): string => `${warna}-${corak}-${visor}`;
export const GAYA_ASAL: GayaTopi = { warna: "asal", corak: "polos", visor: "asal" };
export const KOD_ASAL = kodTopi(GAYA_ASAL);

const mengikutKod = new Map(
  WARNA_TOPI.flatMap((warna) =>
    CORAK_TOPI.flatMap((corak) =>
      VISOR_TOPI.map((visor) => [kodTopi({ warna, corak, visor }), { warna, corak, visor }] as const),
    ),
  ),
);

export const isKodTopi = (raw: unknown): raw is string => typeof raw === "string" && mengikutKod.has(raw);

export const gayaTopiDari = (raw: unknown): GayaTopi => (typeof raw === "string" && mengikutKod.get(raw)) || GAYA_ASAL;
