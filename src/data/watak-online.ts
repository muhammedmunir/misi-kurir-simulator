/** Watak yang dipakai dalam bilik; ia dikunci selepas pemain masuk kali pertama. */
import { isLookCode } from "./courier-look";

export const KUNCI_WATAK = "mks-online-look";
export const KUNCI_WATAK_TETAP = "mks-online-look-kekal";

/** Watak daripada rekod yang baru dibuka pada peranti ini. */
export function ingatWatak(look: string | undefined): void {
  if (!isLookCode(look)) return;
  try {
    localStorage.setItem(KUNCI_WATAK, look);
    localStorage.setItem(KUNCI_WATAK_TETAP, "1");
  } catch {
    // Pelayan masih menetapkan watak yang sama semasa masuk bilik.
  }
}
