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
