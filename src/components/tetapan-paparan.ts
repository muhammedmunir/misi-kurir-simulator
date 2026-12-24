import { useGameStateStore } from "@/store/gamestate";
import { useEffect } from "react";

/** Saiz teks, kontras, warna dan gerakan dipakai pada elemen akar; `index.css` membaca atribut ini. */
export function useTetapanPaparan(): void {
  const { fontScale, colorblindMode, highContrast, reducedMotion } = useGameStateStore((s) => s.settings);
  useEffect(() => {
    const { style, dataset } = document.documentElement;
    style.setProperty("--skala-teks", String(fontScale));
    dataset.teksBesar = String(fontScale > 1);
    dataset.butaWarna = String(colorblindMode);
    dataset.kontras = String(highContrast);
    dataset.tenang = String(reducedMotion);
  }, [fontScale, colorblindMode, highContrast, reducedMotion]);
}
