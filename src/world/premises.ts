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

/** Orang yang sama menjawab pintu setiap kali, dengan nama dan rupa yang sama. */
const PENGHUNI: Readonly<Record<string, { jantina: Jantina; nama: string }>> = {
  "zone-delivery-1": { jantina: "p", nama: "Mak Minah" },
  "zone-delivery-2": { jantina: "p", nama: "Mei Ling" },
  "zone-delivery-3": { jantina: "l", nama: "Kumar" },
  "zone-delivery-4": { jantina: "l", nama: "Hafiz" },
  "zone-delivery-5": { jantina: "p", nama: "Dr. Farah" },
  "zone-delivery-6": { jantina: "l", nama: "Ah Seng" },
  "zone-delivery-7": { jantina: "l", nama: "Raju" },
  "zone-delivery-8": { jantina: "l", nama: "Pak Din" },
  "zone-delivery-9": { jantina: "p", nama: "Siti" },
};
const penghuni = (zoneId: string) => (Object.hasOwn(PENGHUNI, zoneId) ? PENGHUNI[zoneId] : undefined);

export const jantinaPenerima = (zoneId: string): Jantina => penghuni(zoneId)?.jantina ?? "p";
export const namaPenerima = (zoneId: string): string => penghuni(zoneId)?.nama ?? "Aminah";
