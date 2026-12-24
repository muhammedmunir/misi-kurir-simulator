import { STARTER_VEHICLE_ID, isCarLike, modelOf } from "@/vehicles/catalog";

/** Basikal: ringan dan berlubang angin. Terbuka: kapcai dan skuter. Penuh: motor besar. */
export type JenisTopi = "basikal" | "terbuka" | "penuh";
const TERBUKA = new Set(["gen-2-matic", "e-moto-pantas", "kapcai-110"]);

/** Pemandu kereta, van dan lori tidak bertopi. */
export function jenisTopi(id: string | undefined): JenisTopi | undefined {
  if (id === STARTER_VEHICLE_ID) return "basikal";
  if (!id || isCarLike(modelOf(id)?.kind)) return undefined;
  return TERBUKA.has(id) ? "terbuka" : "penuh";
}
