import { create } from "zustand";

/** Tenaga yang sudah dibayar tetapi masih mengalir ke dalam kenderaan; meter ditunjukkan tanpa jumlah ini. */
export const useIsian = create<{
  belum: number /** Kabel cas masih dibawa ke kenderaan. */;
  menyambung: boolean /** Kurier masih memegang alat stesen atau membayar. */;
  beraksi: boolean;
}>(() => ({
  belum: 0,
  menyambung: false,
  beraksi: false,
}));
