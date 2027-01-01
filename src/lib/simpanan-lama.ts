/** Permainan yang tidak dipilih semasa menyambung akaun disimpan pada peranti ini selama 30 hari. */
import type { SaveV1 } from "@/save/save-schema";

const KUNCI = "mks-simpanan-lama";
export const TEMPOH_LAMA_MS = 30 * 24 * 60 * 60 * 1000;
export type SimpananLama = { pada: number; asal: "akaun" | "peranti"; simpanan: SaveV1 };

/** Palsu jika ia tidak dapat ditulis; pemanggil tidak boleh mendakwa sandaran wujud. */
export function simpanLama(asal: SimpananLama["asal"], simpanan: SaveV1, kini = Date.now()): boolean {
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ pada: kini, asal, simpanan } satisfies SimpananLama));
    return true;
  } catch {
    return false;
  }
}

export function bacaLama(kini = Date.now()): SimpananLama | undefined {
  try {
    const lama = JSON.parse(localStorage.getItem(KUNCI) ?? "null") as SimpananLama | null;
    if (!lama?.simpanan?.player || !Number.isFinite(lama.pada)) return undefined;
    if (kini - lama.pada < TEMPOH_LAMA_MS) return lama;
    localStorage.removeItem(KUNCI);
  } catch {
    // Storan disekat atau rosak: tiada sandaran untuk ditawarkan.
  }
  return undefined;
}

export function buangLama(): void {
  try {
    localStorage.removeItem(KUNCI);
  } catch {
    // Tiada apa untuk dibuang.
  }
}
