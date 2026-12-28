import { pusingan } from "@/store/pentas";
import { useEffect } from "react";

const PER_PIKSEL = 0.011;

/** Kurier berpusing apabila pemandangan di belakang helaian, atau pratontonnya, diseret ke sisi. */
export function useSeretKurier(aktif = true): void {
  useEffect(() => {
    if (!aktif) return;
    let jari: { id: number; x: number } | null = null;
    const mula = (e: PointerEvent) => {
      const t = e.target;
      if (!(t instanceof Element) || !t.closest(".layar")) return;
      if (t.closest(".helaian") && !t.closest(".courier-preview")) return;
      jari = { id: e.pointerId, x: e.clientX };
    };
    const gerak = (e: PointerEvent) => {
      if (jari?.id !== e.pointerId) return;
      pusingan.sasar += (e.clientX - jari.x) * PER_PIKSEL;
      jari.x = e.clientX;
    };
    const tamat = () => {
      jari = null;
    };
    window.addEventListener("pointerdown", mula);
    window.addEventListener("pointermove", gerak);
    window.addEventListener("pointerup", tamat);
    window.addEventListener("pointercancel", tamat);
    return () => {
      window.removeEventListener("pointerdown", mula);
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("pointerup", tamat);
      window.removeEventListener("pointercancel", tamat);
      pusingan.sasar = 0;
    };
  }, [aktif]);
}
