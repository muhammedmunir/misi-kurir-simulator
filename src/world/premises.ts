export type PremiseKind = "rumah" | "flat" | "kedai" | "kafe" | "klinik" | "bengkel" | "industri";

export const PREMISES: Readonly<Record<string, PremiseKind>> = {
  "zone-delivery-1": "kedai",
  "zone-delivery-2": "kafe",
  "zone-delivery-3": "industri",
  "zone-delivery-4": "rumah",
  "zone-delivery-5": "klinik",
  "zone-delivery-6": "kafe",
  "zone-delivery-7": "bengkel",
  "zone-delivery-8": "kedai",
  "zone-delivery-9": "flat",
};

export function premiseOf(zoneId: string): PremiseKind {
  return Object.prototype.hasOwnProperty.call(PREMISES, zoneId) ? PREMISES[zoneId] : "rumah";
}

export type Jantina = "p" | "l";

/** Orang yang sama menjawab pintu setiap kali: Mak Minah perempuan, Pak Abu lelaki. */
const PENGHUNI: Readonly<Record<string, Jantina>> = {
  "zone-delivery-1": "p",
  "zone-delivery-2": "p",
  "zone-delivery-3": "l",
  "zone-delivery-4": "l",
  "zone-delivery-5": "p",
  "zone-delivery-6": "l",
  "zone-delivery-7": "l",
  "zone-delivery-8": "l",
  "zone-delivery-9": "p",
};

export const jantinaPenerima = (zoneId: string): Jantina =>
  Object.prototype.hasOwnProperty.call(PENGHUNI, zoneId) ? PENGHUNI[zoneId] : "p";
