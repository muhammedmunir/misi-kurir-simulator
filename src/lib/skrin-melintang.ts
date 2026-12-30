/** Telefon dimainkan secara melintang. Tablet dan komputer tidak terlibat. */
import { useSyncExternalStore } from "react";
import { PORTAL } from "./portal";

const TEGAK = "(orientation: portrait) and (pointer: coarse) and (max-width: 599px)";
const padan = () => typeof window !== "undefined" && window.matchMedia?.(TEGAK).matches === true;

function langgan(ubah: () => void) {
  const m = window.matchMedia?.(TEGAK);
  m?.addEventListener("change", ubah);
  return () => m?.removeEventListener("change", ubah);
}

/** Benar apabila telefon sedang dipegang menegak. */
export const useTegak = () => useSyncExternalStore(langgan, padan, () => false);

type Orientasi = ScreenOrientation & { lock?: (arah: "landscape") => Promise<void> };

const telefon = () =>
  window.matchMedia?.("(pointer: coarse)").matches === true && Math.min(screen.width, screen.height) < 600;

/** iPhone tidak menyokong kunci putaran daripada laman web; pemain memusingkannya sendiri. */
export const bolehKunci = () =>
  typeof (screen.orientation as Orientasi | undefined)?.lock === "function" && document.fullscreenEnabled === true;

/** Skrin penuh dahulu: pelayar hanya membenarkan kunci putaran dalam skrin penuh, dan hanya selepas satu ketikan. */
export async function kunciMelintang(): Promise<void> {
  // Pelayar automatik tidak boleh mengubah saiz tetingkap skrin penuh, jadi ujian susun atur akan tersangkut.
  if (PORTAL || navigator.webdriver || !telefon() || !bolehKunci()) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as Orientasi).lock?.("landscape");
  } catch {
    // Ditolak pelayar: skrin "Pusingkan telefon" mengambil alih.
  }
}
