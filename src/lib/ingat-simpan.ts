/** Bila tetamu diberitahu bahawa kemajuannya hanya ada dalam pelayar ini. */
import type { SaveV1 } from "@/save/save-schema";

const KUNCI = "mks-ingat-simpan";
/** Paling banyak tiga kali bagi setiap permainan: milestone awal, kemudian tahap 5 dan tahap 10. */
export type Peringatan = "mula" | "tahap-5" | "tahap-10";
const TURUTAN: readonly Peringatan[] = ["mula", "tahap-5", "tahap-10"];

type Kemajuan = {
  player: Pick<SaveV1["player"], "id" | "level">;
  vehicles: readonly { id: string; owned: boolean }[];
  hari: number;
};

function tercapai({ player, vehicles, hari }: Kemajuan): number {
  if (player.level >= 10) return 2;
  if (player.level >= 5) return 1;
  return hari > 0 || vehicles.some((v) => v.owned && v.id !== "basikal") ? 0 : -1;
}

function dibaca(id: string): number {
  try {
    const simpan = JSON.parse(localStorage.getItem(KUNCI) ?? "null");
    return simpan?.id === id && Number.isInteger(simpan.sampai) ? simpan.sampai : -1;
  } catch {
    return -1;
  }
}

/** Peringatan yang patut ditunjukkan sekarang. Peringkat yang terlepas dilangkau, bukan dikumpulkan. */
export function perluIngat(k: Kemajuan): Peringatan | null {
  const sampai = tercapai(k);
  return sampai > dibaca(k.player.id) ? TURUTAN[sampai] : null;
}

export function catatIngat(id: string, p: Peringatan): void {
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ id, sampai: TURUTAN.indexOf(p) }));
  } catch {
    // Storan disekat: peringatan muncul semula pada lawatan seterusnya.
  }
}

/** Permainan yang baru bermula mengalah kepada akaun tanpa soalan. Kerja dalam bilik menaikkan tahap tanpa kiraan serahan. */
export const BARU_BERMULA = 3;
export const baruBermula = (player: Pick<SaveV1["player"], "successfulDeliveries" | "level">): boolean =>
  player.successfulDeliveries < BARU_BERMULA && player.level < BARU_BERMULA;

/** Minta pelayar tidak membuang simpanan apabila storan penuh. Jawapannya tidak mengubah permainan. */
export async function mintaStoranKekal(): Promise<boolean> {
  try {
    const { storage } = navigator;
    if (!storage?.persist) return false;
    return (await storage.persisted()) || (await storage.persist());
  } catch {
    return false;
  }
}
