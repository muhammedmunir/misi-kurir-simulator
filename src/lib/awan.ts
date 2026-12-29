/** Keadaan simpanan Google pada peranti ini. Aliran yang menulisnya berada dalam `selaras.ts` dan `awan-urus.ts`. */
import { type KepalaAwan, type RingkasPermainan, SIMPANAN_MAKS } from "@/bersama/awan";
import { jumlahXP } from "@/career/tahap";
import { fullMode } from "@/dev/full-mode";
import type { SaveV1 } from "@/save/save-schema";
import { create } from "zustand";
import { onlineUrl } from "./online-client";
import { KUNCI_JEJAK_AWAN as KUNCI, adaIdentiti, terpautGoogle } from "./online-identity";

/** `tanda` ialah kemajuan pada kali terakhir peranti dan akaun memegang permainan yang sama. */
export type JejakAwan = { rev: number; tanda: string; masa: number };
export type Konflik = KepalaAwan & {
  simpanan: SaveV1;
  peranti: RingkasPermainan;
  /** Kedua-duanya bermula daripada permainan yang sama. */
  serumpun: boolean;
};

type KeadaanAwan = {
  /** Penghantaran berhenti sehingga pemain memilih permainan di menu. */
  tertunda: boolean;
  konflik?: Konflik;
  /** `keluar`: peranti ini perlu log masuk semula. `versi`: simpanan ditulis oleh versi permainan yang lebih baharu. */
  sebab?: "keluar" | "versi";
  masa?: number;
};

export function bacaJejak(): JejakAwan | undefined {
  try {
    const { rev, tanda, masa } = JSON.parse(localStorage.getItem(KUNCI) ?? "null") ?? {};
    return Number.isSafeInteger(rev) && typeof tanda === "string" && Number.isFinite(masa)
      ? { rev, tanda, masa }
      : undefined;
  } catch {
    return undefined;
  }
}

export const useAwan = create<KeadaanAwan>(() => ({ tertunda: false, masa: bacaJejak()?.masa }));

export function tulisJejak(jejak: JejakAwan | undefined): void {
  try {
    if (jejak) localStorage.setItem(KUNCI, JSON.stringify(jejak));
    else localStorage.removeItem(KUNCI);
  } catch {
    // Tanpa jejak, pemain ditanya semula pada lawatan seterusnya; tiada permainan ditimpa.
  }
  useAwan.setState({ masa: jejak?.masa });
}

/** Tanpa akaun Google, simpanan penuh tidak pernah meninggalkan peranti. */
export const awanAktif = (): boolean => !fullMode && !!onlineUrl() && adaIdentiti() && terpautGoogle();

/**
 * Cap kemajuan sebenar. Kedudukan, jam dan larasan daripada akaun tidak dikira, supaya peranti yang sekadar dibuka
 * tidak dianggap mempunyai permainan yang berbeza.
 */
export function tandaKemajuan({ player, vehicles, career }: Pick<SaveV1, "player" | "vehicles" | "career">): string {
  const { wang = 0, xp = 0 } = player.akaun ?? {};
  return JSON.stringify([
    player.id,
    player.successfulDeliveries,
    jumlahXP(player) - xp,
    Math.round((player.money - wang) * 100),
    career?.day ?? 0,
    vehicles.filter((v) => v.owned).length,
    player.gudang ?? 0,
    player.topi?.milik.length ?? 0,
    // Ditambah hanya apabila ada, supaya cap permainan lama tidak berubah.
    ...(player.rupa ? [player.rupa.milik.length] : []),
  ]);
}

export const ringkasSimpanan = ({ player, career, savedAt, jamAkhir }: SaveV1): RingkasPermainan => ({
  nama: player.name,
  hari: career?.day ?? 0,
  tahap: player.level,
  wang: player.money,
  // Simpanan ditulis semula apabila menu dibuka; jam permainan hanya bergerak apabila ia dimainkan.
  pada: jamAkhir ?? savedAt,
});

/** Simpanan yang sedia dihantar, atau `undefined` apabila ia tidak patut dihantar. */
export function simpananUntukAkaun(save: SaveV1, salasilah: string) {
  if (!awanAktif()) return undefined;
  const { wang = 0, xp = 0 } = save.player.akaun ?? {};
  const simpanan: SaveV1 = { ...save, player: { ...save.player, akaun: { salasilah, wang, xp } } };
  if (JSON.stringify(simpanan).length > SIMPANAN_MAKS) return undefined;
  return { simpanan, asas: bacaJejak()?.rev ?? 0 };
}
