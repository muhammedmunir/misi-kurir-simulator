/** Tiga orang yang sentiasa berada di tempatnya: ketua gudang, penjual kenderaan dan mekanik. */
import { useTutorial } from "@/tutorial/simpanan";

export type IdWatak = "din" | "penjual" | "raju";

export const WATAK: Record<IdWatak, { nama: string; kerja: string; x: number; z: number; arah: number }> = {
  din: { nama: "Abang Din", kerja: "Ketua gudang", x: 14.8, z: 16.6, arah: 2.28 },
  penjual: { nama: "Kak Lina", kerja: "Penjual kenderaan", x: 24.4, z: 9.9, arah: -2.4 },
  raju: { nama: "Raju", kerja: "Mekanik", x: 62.3, z: -12, arah: 0 },
};

/** Semasa tutorial, Abang Din berjalan bersama kurier baharu dan yang lain belum diperkenalkan. */
export const watakBertugas = (): boolean => {
  const { mula, selesai } = useTutorial.getState();
  return selesai || !mula;
};
