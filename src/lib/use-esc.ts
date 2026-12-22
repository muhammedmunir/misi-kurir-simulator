import { useEffect, useRef } from "react";

/**
 * `Escape` menutup skrin atau panel; null apabila ia tidak boleh ditutup sekarang.
 * Dialog asli yang terbuka di atas skrin itu ditutup dahulu oleh pelayar, jadi kekunci tidak disentuh.
 */
export function useEsc(tutup: (() => void) | null): void {
  const terkini = useRef(tutup);
  terkini.current = tutup;
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || !terkini.current) return;
      if (document.querySelector("dialog.replace-confirm[open]")) return;
      e.preventDefault();
      terkini.current();
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);
}
