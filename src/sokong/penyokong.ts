/** Kod penyokong pada peranti ini. Hadiahnya hiasan sahaja: satu corak topi, tanpa kelebihan dalam permainan. */
import { bacaKod, janaKod } from "@/bersama/penyokong";
import { onlineEndpoint, onlineUrl } from "@/lib/online-client";
import { alamatSokongan } from "@/lib/sokongan";
import { KOD_ASAL } from "@/online/gaya-topi";
import { useGameStateStore } from "@/store/gamestate";
import { create } from "zustand";

const KUNCI = "mks-penyokong";
export const CORAK_PENYOKONG = "corak:hati";

type Keadaan = { kod: string; sah: boolean; disalin: boolean };
const rawak = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

function baca(): Keadaan {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI) ?? "null") as Partial<Keadaan> | null;
    const kod = bacaKod(s?.kod);
    if (kod) return { kod, sah: s?.sah === true, disalin: s?.disalin === true };
  } catch {
    // Storan rosak atau disekat: kod baharu dijana.
  }
  return { kod: janaKod(rawak), sah: false, disalin: false };
}

export const usePenyokong = create<Keadaan>(baca);

function tetapkan(ubah: Partial<Keadaan>) {
  usePenyokong.setState(ubah);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(usePenyokong.getState()));
  } catch {
    // Kod kekal sehingga halaman ditutup.
  }
}

/** Kod hanya berguna jika ada halaman sumbangan dan pelayan yang boleh mengesahkannya. */
export const adaHadiahPenyokong = (): boolean => alamatSokongan() !== null && !!onlineUrl();

/** `false` = pelayar tidak membenarkan salinan; pemain menyalin kod yang dipaparkan. */
export async function salinKod(): Promise<boolean> {
  tetapkan({ disalin: true });
  try {
    await navigator.clipboard.writeText(usePenyokong.getState().kod);
    return true;
  } catch {
    return false;
  }
}

/** `lain`: kod daripada peranti lain. Kod semasa hanya diganti selepas kod itu disahkan. */
export async function semakKod(lain?: string): Promise<"sah" | "belum" | "gagal" | "format"> {
  const kod = lain === undefined ? usePenyokong.getState().kod : bacaKod(lain);
  if (!kod) return "format";
  try {
    const jawapan = await fetch(onlineEndpoint("/penyokong"), {
      method: "POST",
      body: JSON.stringify({ kod }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!jawapan.ok) return "gagal";
    if (((await jawapan.json()) as { penyokong?: unknown }).penyokong !== true) return "belum";
    tetapkan({ kod, sah: true });
    return "sah";
  } catch {
    return "gagal";
  }
}

/** Corak masuk ke dalam simpanan, jadi ia kekal walaupun pemain bermain tanpa internet. */
export function beriCorakPenyokong(): void {
  const { player } = useGameStateStore.getState();
  if (!usePenyokong.getState().sah || !player || player.topi?.milik.includes(CORAK_PENYOKONG)) return;
  useGameStateStore.setState(({ vehicleSaveRevision }) => ({
    player: {
      ...player,
      topi: { gaya: player.topi?.gaya ?? KOD_ASAL, milik: [...(player.topi?.milik ?? []), CORAK_PENYOKONG] },
    },
    vehicleSaveRevision: vehicleSaveRevision + 1,
  }));
}
