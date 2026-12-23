import { create } from "zustand";

/** Tenaga yang sudah dibayar tetapi masih mengalir ke dalam kenderaan; meter ditunjukkan tanpa jumlah ini. */
export const useIsian = create<{ belum: number }>(() => ({ belum: 0 }));
