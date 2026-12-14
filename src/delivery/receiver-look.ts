import type { PremiseKind } from "@/world/premises";

export type Outfit = "biasa" | "apron" | "kot-putih" | "baju-kerja";

const OUTFITS: Record<PremiseKind, Outfit> = {
  rumah: "biasa",
  flat: "biasa",
  kedai: "apron",
  kafe: "apron",
  klinik: "kot-putih",
  bengkel: "baju-kerja",
  industri: "baju-kerja",
};

export function receiverOutfit(kind: PremiseKind): Outfit {
  return OUTFITS[kind];
}
