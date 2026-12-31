/** Kemajuan tutorial milik peranti, bukan simpanan permainan. */
import { create } from "zustand";

export const KUNCI_TUTORIAL = "mks-tutorial";

interface Rekod {
  selesai: boolean;
  /** Tutorial sudah bermula dan belum ditamatkan, jadi ia bersambung selepas HUD dipasang semula. */
  mula: boolean;
  /** Diminta semula dari Tetapan, walaupun kurier sudah pernah menghantar. */
  ulang: boolean;
  petua: string[];
  /** Rekod ini kekal walaupun permainan baharu dimulakan; dipakai oleh ujian automatik yang tidak memerlukan panduan. */
  kekal?: boolean;
}

function baca(): Rekod {
  try {
    const r = JSON.parse(localStorage.getItem(KUNCI_TUTORIAL) ?? "{}") as Partial<Rekod> | null;
    return {
      selesai: r?.selesai === true,
      mula: r?.mula === true,
      ulang: r?.ulang === true,
      petua: Array.isArray(r?.petua) ? r.petua.filter((x) => typeof x === "string") : [],
      kekal: r?.kekal === true || undefined,
    };
  } catch {
    return { selesai: false, mula: false, ulang: false, petua: [] };
  }
}

export const useTutorial = create<Rekod>(baca);

/** Rekod dalam pelayar diganti dari luar, contohnya oleh simpanan akaun portal. */
export const bacaSemulaTutorial = () => useTutorial.setState(baca());

/** Bonus harian yang belum diambil, dan sama ada kadnya sedang terbuka. */
export const useBonus = create<{ ada: boolean; buka: boolean }>(() => ({ ada: false, buka: false }));

function simpan(ubah: Partial<Rekod>) {
  useTutorial.setState(ubah);
  const { selesai, mula, ulang, petua, kekal } = useTutorial.getState();
  try {
    localStorage.setItem(KUNCI_TUTORIAL, JSON.stringify({ selesai, mula, ulang, petua, kekal }));
  } catch {
    // Storan disekat: tutorial tetap tamat untuk sesi ini.
  }
}

export const mulaTutorial = () => {
  if (!useTutorial.getState().mula) simpan({ mula: true });
};
/** Permainan baharu bermula dari kosong, jadi panduan dan petuanya juga bermula semula. */
export const tutorialPermainanBaharu = () => {
  if (!useTutorial.getState().kekal) simpan({ selesai: false, mula: false, ulang: false, petua: [] });
};
export const tamatTutorial = () => simpan({ selesai: true, mula: false, ulang: false });
export const ulangTutorial = () => simpan({ selesai: false, ulang: true, petua: [] });
export const petuaDibaca = (id: string) => simpan({ petua: [...useTutorial.getState().petua, id] });
