import { mulaMuat, siapMuat } from "@/store/muat";
import { useProgress } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";

const HAD_TUNGGU_MS = 20_000;

/** Rupa ringan siap apabila tiada muat turun berbaki dan bandar sudah dilukis. */
export function TandaSiap() {
  const keadaan = useRef({ siap: false, senyap: 0, mula: 0 });
  useEffect(() => {
    keadaan.current = { siap: false, senyap: 0, mula: performance.now() };
    mulaMuat();
    return mulaMuat;
  }, []);
  useFrame(() => {
    const k = keadaan.current;
    if (k.siap) return;
    k.senyap = useProgress.getState().active ? 0 : k.senyap + 1;
    // Fail yang tersangkut tidak boleh menahan pemain di skrin muat.
    if (k.senyap < 3 && performance.now() - k.mula < HAD_TUNGGU_MS) return;
    k.siap = true;
    siapMuat();
  });
  return null;
}
