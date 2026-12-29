export const COURIER_MODELS = ["lelaki", "perempuan"] as const;
export const COURIER_COLORS = ["biru", "hijau", "merah"] as const;

export const KULIT = ["cerah", "langsat", "sawo", "coklat", "gelap", "hitam"] as const;
export const RAMBUT = {
  lelaki: ["kemas", "cepak", "pacak", "tegak", "jambul"],
  perempuan: ["lepas", "bob", "sanggul", "poni", "ekor", "tudung"],
} as const;
export const WARNA_RAMBUT = ["hitam", "perang", "coklat", "kelabu"] as const;
export const WARNA_TUDUNG = ["biru", "krim", "merah", "hitam", "hijau", "ungu"] as const;
export const JANGGUT = ["tiada", "misai", "goti", "penuh", "sisi"] as const;
export const KACA = ["tiada", "kaca"] as const;
/** Baju daripada butik; `seragam` memakai warna seragam kurier. */
export const BAJU = ["seragam", "kuning", "jingga", "ungu", "kelabu", "hitam", "putih"] as const;
export const CORAK_BAJU = ["polos", "jalur", "petak", "batik"] as const;
export type BajuKhas = Exclude<(typeof BAJU)[number], "seragam">;
export type CorakBaju = (typeof CORAK_BAJU)[number];

type Rambut = (typeof RAMBUT)[keyof typeof RAMBUT][number];

/** Penampilan yang dipilih pemain. Kurier lama tidak mempunyainya dan kekal dengan rupa asalnya. */
export type Gaya = Readonly<{
  kulit: (typeof KULIT)[number];
  rambut: Rambut;
  /** Warna rambut, atau warna tudung apabila `rambut` ialah tudung. */
  warna: (typeof WARNA_RAMBUT)[number] | (typeof WARNA_TUDUNG)[number];
  janggut: (typeof JANGGUT)[number];
  kaca: boolean;
  /** Tiada bermakna baju seragam. */
  baju?: BajuKhas;
  /** Tiada bermakna polos. */
  corak?: Exclude<CorakBaju, "polos">;
}>;

export type CourierLook = Readonly<{
  model: (typeof COURIER_MODELS)[number];
  color: (typeof COURIER_COLORS)[number];
  gaya?: Gaya;
}>;

export const DEFAULT_COURIER_LOOK: CourierLook = { model: "lelaki", color: "biru" };

export const GAYA_MULA: Record<CourierLook["model"], Gaya> = {
  lelaki: { kulit: "sawo", rambut: "kemas", warna: "hitam", janggut: "tiada", kaca: false },
  perempuan: { kulit: "sawo", rambut: "lepas", warna: "hitam", janggut: "tiada", kaca: false },
};

export const warnaUntuk = (rambut: Rambut): readonly Gaya["warna"][] =>
  rambut === "tudung" ? WARNA_TUDUNG : WARNA_RAMBUT;

const angka = (senarai: readonly string[], nilai: string) => Math.max(0, senarai.indexOf(nilai));

/**
 * `lelaki-biru` bagi kurier lama; `lelaki-biru-20010` membawa kulit, rambut, warna, janggut dan kaca.
 * Dua angka lagi, baju dan corak, hanya ditulis apabila kurier memakai pakaian daripada butik.
 */
export function lookCode({ model, color, gaya }: CourierLook): string {
  const asas = `${model}-${color}`;
  if (!gaya) return asas;
  const { kulit, rambut, warna, janggut, kaca } = gaya;
  const pakaian = `${angka(BAJU, gaya.baju ?? "seragam")}${angka(CORAK_BAJU, gaya.corak ?? "polos")}`;
  return `${asas}-${angka(KULIT, kulit)}${angka(RAMBUT[model], rambut)}${angka(warnaUntuk(rambut), warna)}${angka(JANGGUT, janggut)}${+kaca}${pakaian === "00" ? "" : pakaian}`;
}

const looksByCode = new Map<string, CourierLook>(
  COURIER_MODELS.flatMap((model) =>
    COURIER_COLORS.map((color) => [lookCode({ model, color }), { model, color }] as const),
  ),
);

const KOD_GAYA = /^((lelaki|perempuan)-[a-z]+)-(\d)(\d)(\d)(\d)(\d)(?:(?!00)(\d)(\d))?$/;

function baca(raw: unknown): CourierLook | undefined {
  if (typeof raw !== "string" || raw.length > 32) return undefined;
  const sedia = looksByCode.get(raw);
  if (sedia) return sedia;
  const m = KOD_GAYA.exec(raw);
  const asas = m && looksByCode.get(m[1]);
  if (!asas) return undefined;
  const [k, r, w, j, c, b, p] = m.slice(3).map((n) => Number(n ?? 0));
  const rambut = RAMBUT[asas.model][r];
  if (!KULIT[k] || !rambut || !warnaUntuk(rambut)[w] || !JANGGUT[j] || !KACA[c]) return undefined;
  if (asas.model === "perempuan" && j) return undefined;
  const baju = BAJU[b];
  const corak = CORAK_BAJU[p];
  if (!baju || !corak) return undefined;
  const look = {
    ...asas,
    gaya: {
      kulit: KULIT[k],
      rambut,
      warna: warnaUntuk(rambut)[w],
      janggut: JANGGUT[j],
      kaca: c === 1,
      ...(baju === "seragam" ? {} : { baju }),
      ...(corak === "polos" ? {} : { corak }),
    },
  };
  // Kod yang sama memulangkan objek yang sama, jadi model tidak dibina semula. Bilangannya terhad oleh semakan di atas.
  looksByCode.set(raw, look);
  return look;
}

export function isLookCode(raw: unknown): raw is string {
  return baca(raw) !== undefined;
}

export function courierLookOf(raw: unknown): CourierLook {
  return baca(raw) ?? DEFAULT_COURIER_LOOK;
}

/** Watak yang sama walaupun rambut atau pakaiannya berubah. Tanpa rupa lama, apa-apa pilihan diterima. */
export const watakSama = (lama: string | undefined, baharu: string): boolean =>
  !isLookCode(lama) || courierLookOf(lama).model === courierLookOf(baharu).model;

/** Tukar satu pilihan; pilihan lain yang tidak lagi sah dibetulkan, bukan dibuang. */
export function ubahGaya(look: CourierLook, tukar: Partial<Gaya>): CourierLook {
  const gaya = { ...(look.gaya ?? GAYA_MULA[look.model]), ...tukar };
  if (!warnaUntuk(gaya.rambut).includes(gaya.warna)) gaya.warna = warnaUntuk(gaya.rambut)[0];
  return { ...look, gaya };
}

/** Bertukar jantina mengekalkan warna kulit, cermin mata dan seragam. */
export function ubahModel(look: CourierLook, model: CourierLook["model"]): CourierLook {
  const lama = look.gaya ?? GAYA_MULA[look.model];
  return { ...look, model, gaya: { ...GAYA_MULA[model], kulit: lama.kulit, kaca: lama.kaca } };
}

/** Rupa lain secara rawak; kebanyakannya tanpa cermin mata, dan separuh kurier wanita bertudung. */
export function rupaRawak(rawak: () => number = Math.random): CourierLook {
  const pilih = <X>(senarai: readonly X[]): X =>
    senarai[Math.min(senarai.length - 1, Math.floor(rawak() * senarai.length))];
  const model = pilih(COURIER_MODELS);
  const rambut = model === "perempuan" && rawak() < 0.5 ? "tudung" : pilih(RAMBUT[model]);
  return {
    model,
    color: pilih(COURIER_COLORS),
    gaya: {
      kulit: pilih(KULIT),
      rambut,
      warna: rambut === "tudung" ? pilih(WARNA_TUDUNG) : rawak() < 0.7 ? "hitam" : pilih(WARNA_RAMBUT),
      janggut: model === "perempuan" || rawak() < 0.4 ? "tiada" : pilih(JANGGUT),
      kaca: rawak() < 0.25,
    },
  };
}
