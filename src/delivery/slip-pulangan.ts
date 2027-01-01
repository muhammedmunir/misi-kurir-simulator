/** Slip yang dicop di meja isihan sebelum ringkasan manifest dipaparkan. */
import { create } from "zustand";

export interface Slip {
  esok: number;
  pulang: number;
  /** Parsel yang diletak sendiri oleh kurier di atas meja. */
  diMeja: number;
}

/** `slip` menahan ringkasan; `tertulis` apabila parsel sudah di atas meja dan slipnya dicop. */
export const useSlip = create<{ slip: Slip | null; tertulis: boolean }>(() => ({ slip: null, tertulis: false }));

/** Slip dicop walaupun gerakan meletak parsel terganggu, supaya ringkasan tidak tertahan. */
const TUNGGU_MS = 2600;
const TERUS_MS = 120;
const BACA_MS = 1700;
let pemasa: ReturnType<typeof setTimeout> | undefined;
let bip: (() => void) | undefined;

/** Parsel sudah di atas meja: cop slipnya, kemudian beri masa untuk membacanya. */
export function copSlip(): void {
  if (!useSlip.getState().slip || useSlip.getState().tertulis) return;
  clearTimeout(pemasa);
  useSlip.setState({ tertulis: true });
  bip?.();
  pemasa = setTimeout(() => useSlip.setState({ slip: null, tertulis: false }), BACA_MS);
}

/** `menunggu`: kurier sedang meletak parsel, dan `copSlip` dipanggil apabila dia selesai. */
export function mulaSlip(slip: Slip, menunggu: boolean, bunyi?: () => void): void {
  clearTimeout(pemasa);
  bip = bunyi;
  useSlip.setState({ slip, tertulis: false });
  pemasa = setTimeout(copSlip, menunggu ? TUNGGU_MS : TERUS_MS);
}
