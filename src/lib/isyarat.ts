/** Isyarat cepat antara pemain sebilik (Pelan 062). */
import { ISYARAT } from "@/online/protocol";
import { create } from "zustand";

export interface Isyarat {
  no: number;
  id: string;
  k: number;
}

const PAPAR_MS = 5_000;
const MAKS = 3;
let no = 0;

export const useIsyarat = create<{ senarai: Isyarat[] }>(() => ({ senarai: [] }));

/** Setiap pemain memegang satu baris; isyarat baharunya menggantikan yang lama. */
export function terimaIsyarat(id: string, k: number): void {
  if (!ISYARAT[k]) return;
  const baharu = { no: ++no, id, k };
  useIsyarat.setState(({ senarai }) => ({ senarai: [...senarai.filter((i) => i.id !== id), baharu].slice(-MAKS) }));
  setTimeout(() => useIsyarat.setState(({ senarai }) => ({ senarai: senarai.filter((i) => i !== baharu) })), PAPAR_MS);
}

export const teksIsyarat = (id: string): string | undefined => {
  const ada = useIsyarat.getState().senarai.find((i) => i.id === id);
  return ada && ISYARAT[ada.k];
};
