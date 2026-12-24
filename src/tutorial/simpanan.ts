/** Kemajuan tutorial milik peranti, bukan simpanan permainan. */
import { create } from "zustand";

export const KUNCI_TUTORIAL = "mks-tutorial";

interface Rekod {
  selesai: boolean;
  /** Diminta semula dari Tetapan, walaupun kurier sudah pernah menghantar. */
  ulang: boolean;
  petua: string[];
}

function baca(): Rekod {
  try {
    const r = JSON.parse(localStorage.getItem(KUNCI_TUTORIAL) ?? "{}") as Partial<Rekod> | null;
    return {
      selesai: r?.selesai === true,
      ulang: r?.ulang === true,
      petua: Array.isArray(r?.petua) ? r.petua.filter((x) => typeof x === "string") : [],
    };
  } catch {
    return { selesai: false, ulang: false, petua: [] };
  }
}

export const useTutorial = create<Rekod>(baca);

/** Bonus harian yang belum diambil, dan sama ada kadnya sedang terbuka. */
export const useBonus = create<{ ada: boolean; buka: boolean }>(() => ({ ada: false, buka: false }));

function simpan(ubah: Partial<Rekod>) {
  useTutorial.setState(ubah);
  const { selesai, ulang, petua } = useTutorial.getState();
  try {
    localStorage.setItem(KUNCI_TUTORIAL, JSON.stringify({ selesai, ulang, petua }));
  } catch {
    // Storan disekat: tutorial tetap tamat untuk sesi ini.
  }
}

export const tamatTutorial = () => simpan({ selesai: true, ulang: false });
export const ulangTutorial = () => simpan({ selesai: false, ulang: true, petua: [] });
export const petuaDibaca = (id: string) => simpan({ petua: [...useTutorial.getState().petua, id] });
