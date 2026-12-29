/** Harga gaya rambut dan pakaian. Hanya rupa dijual, tanpa sebarang kelebihan; warna kulit tidak pernah dijual. */
import {
  type BajuKhas,
  COURIER_COLORS,
  type CorakBaju,
  type CourierLook,
  GAYA_MULA,
  type Gaya,
  courierLookOf,
  isLookCode,
  ubahGaya,
} from "@/data/courier-look";
import { KUNCI_WATAK } from "@/data/watak-online";
import type { RupaPemain } from "@/types/game";

export type BahagianRupa = "rambut" | "warna" | "tudung" | "janggut" | "kaca" | "baju" | "corak";
export type PilihanBaju = CourierLook["color"] | BajuKhas;

const RAMBUT: Record<Gaya["rambut"], number> = {
  kemas: 40,
  cepak: 40,
  pacak: 55,
  tegak: 55,
  jambul: 70,
  lepas: 50,
  bob: 60,
  sanggul: 60,
  poni: 70,
  ekor: 60,
  tudung: 0,
};
const JANGGUT: Record<Gaya["janggut"], number> = { tiada: 0, misai: 25, goti: 30, penuh: 45, sisi: 35 };
const BAJU: Record<BajuKhas, number> = { kuning: 90, jingga: 90, ungu: 110, kelabu: 110, hitam: 140, putih: 140 };
const CORAK: Record<CorakBaju, number> = { polos: 0, jalur: 120, petak: 180, batik: 320 };
const WARNA_RAMBUT = 60;
const TUDUNG = 45;
const KACA = 80;

const gayaDari = (look: CourierLook): Gaya => look.gaya ?? GAYA_MULA[look.model];
export const bajuDari = (look: CourierLook): PilihanBaju => look.gaya?.baju ?? look.color;

export function hargaRupa(b: BahagianRupa, id: string): number | undefined {
  const jadual: Record<BahagianRupa, Record<string, number>> = {
    rambut: RAMBUT,
    warna: { hitam: 0, perang: WARNA_RAMBUT, coklat: WARNA_RAMBUT, kelabu: WARNA_RAMBUT },
    tudung: { biru: TUDUNG, krim: TUDUNG, merah: TUDUNG, hitam: TUDUNG, hijau: TUDUNG, ungu: TUDUNG },
    janggut: JANGGUT,
    kaca: { tanpa: 0, pakai: KACA },
    baju: { ...Object.fromEntries(COURIER_COLORS.map((c) => [c, 0])), ...BAJU },
    corak: CORAK,
  };
  return Object.hasOwn(jadual[b], id) ? jadual[b][id] : undefined;
}

/** Barang yang dipakai oleh satu rupa, contohnya `rambut:bob`. */
export function barangRupa(look: CourierLook): string[] {
  const g = gayaDari(look);
  const tudung = g.rambut === "tudung";
  return [
    ...(tudung ? [`tudung:${g.warna}`] : [`rambut:${g.rambut}`, `warna:${g.warna}`]),
    `janggut:${g.janggut}`,
    `kaca:${g.kaca ? "pakai" : "tanpa"}`,
    `baju:${bajuDari(look)}`,
    `corak:${g.corak ?? "polos"}`,
  ];
}

const hargaBarang = (barang: string): number | undefined => {
  const [b, id] = barang.split(":");
  return hargaRupa(b as BahagianRupa, id);
};

/** Yang sedang dipakai dan yang pernah dipakai milik pemain; barang percuma sentiasa miliknya. */
export function sudahMilikRupa(rupa: RupaPemain | undefined, kini: CourierLook, b: BahagianRupa, id: string): boolean {
  const barang = `${b}:${id}`;
  return hargaRupa(b, id) === 0 || barangRupa(kini).includes(barang) || !!rupa?.milik.includes(barang);
}

/** `milik` menyimpan rupa lama juga, jadi kembali kepada rambut asal tidak pernah dibayar. */
export function kosRupa(rupa: RupaPemain | undefined, kini: CourierLook, baharu: CourierLook) {
  const ada = new Set([...(rupa?.milik ?? []), ...barangRupa(kini)]);
  const belum = barangRupa(baharu).filter((x) => hargaBarang(x) !== 0 && !ada.has(x));
  return {
    harga: belum.reduce((n, x) => n + (hargaBarang(x) ?? 0), 0),
    milik: [...ada, ...belum].filter((x) => hargaBarang(x) !== 0),
  };
}

export function ubahBaju(look: CourierLook, baju: PilihanBaju): CourierLook {
  const seragam = COURIER_COLORS.find((c) => c === baju);
  return seragam
    ? { ...ubahGaya(look, { baju: undefined }), color: seragam }
    : ubahGaya(look, { baju: baju as BajuKhas });
}

/** Bilangan set lengkap yang boleh disimpan dalam almari. */
export const BILANGAN_SET = 3;

export function bacaRupa(raw: unknown): RupaPemain | undefined {
  const { milik, set } = (raw && typeof raw === "object" ? raw : {}) as { milik?: unknown; set?: unknown };
  if (!Array.isArray(milik)) return undefined;
  return {
    milik: [...new Set(milik.filter((m): m is string => typeof m === "string" && BENTUK.test(m) && !!hargaBarang(m)))],
    ...(Array.isArray(set)
      ? { set: Array.from({ length: BILANGAN_SET }, (_, i) => (isLookCode(set[i]) ? set[i] : null)) }
      : {}),
  };
}
const BENTUK = /^(rambut|warna|tudung|janggut|kaca|baju|corak):[a-z]+$/;

/** Main bersama menyimpan rupanya sendiri; ia mengikut kedai hanya apabila kurier itu orang yang sama. */
export function ingatRupa(kod: string): void {
  try {
    const lama = localStorage.getItem(KUNCI_WATAK);
    if (isLookCode(lama) && courierLookOf(lama).model === courierLookOf(kod).model)
      localStorage.setItem(KUNCI_WATAK, kod);
  } catch {
    // Tanpa storan, main bersama kekal dengan rupa lama.
  }
}
