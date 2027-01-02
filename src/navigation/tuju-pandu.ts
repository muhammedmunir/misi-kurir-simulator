/**
 * Tempat berhenti yang sedang dihampiri oleh pemandu, untuk bantuan hendal (`bantu-pandu.ts`). Papan arah mengisinya
 * sepuluh kali sesaat, jadi fizik kenderaan tidak perlu mengira laluan atau mengimport navigasi.
 */
export interface TujuPandu {
  x: number;
  z: number;
  /** Tempat itu berada di belakang: pemandu disuruh berpusing balik. */
  pusing: boolean;
}
export const tujuPandu: { kini: TujuPandu | null } = { kini: null };
