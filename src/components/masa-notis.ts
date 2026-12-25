import { useTempat } from "@/malam/tempat";
import { useEffect } from "react";

/** Notis berkala menunggu sementara panel tempat terbuka, supaya ia tidak menutup pemandangan atau tamat tanpa dibaca. */
export function useMasaNotis<T>(papar: T | undefined, set: (v: undefined) => void, ms: number): T | undefined {
  const tunggu = useTempat((s) => s.buka !== null);
  useEffect(() => {
    if (papar === undefined || tunggu) return;
    const id = window.setTimeout(() => set(undefined), ms);
    return () => window.clearTimeout(id);
  }, [papar, set, ms, tunggu]);
  return tunggu ? undefined : papar;
}
