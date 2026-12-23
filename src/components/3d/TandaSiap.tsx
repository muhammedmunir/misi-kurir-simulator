import { mulaMuat, siapMuat } from "@/store/muat";
import { useProgress } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";

const HAD_TUNGGU_MS = 20_000;

/** Rupa ringan siap apabila tiada muat turun berbaki dan bandar sudah benar-benar dilukis. */
export function TandaSiap() {
  const keadaan = useRef({ siap: false, dilukis: false, senyap: 0, mula: 0 });
  useEffect(() => {
    keadaan.current = { siap: false, dilukis: false, senyap: 0, mula: performance.now() };
    mulaMuat();
    return mulaMuat;
  }, []);
  useFrame(({ gl }) => {
    const k = keadaan.current;
    if (k.siap) return;
    k.senyap = useProgress.getState().active ? 0 : k.senyap + 1;
    // Fail yang tersangkut tidak boleh menahan pemain di skrin muat.
    if (k.senyap < 3 && performance.now() - k.mula < HAD_TUNGGU_MS) return;
    if (!k.dilukis) {
      // Arahan lukis berbaris dalam GPU. Membaca satu piksel menunggu semuanya selesai di belakang tirai, bukan selepasnya.
      const konteks = gl.getContext();
      konteks.readPixels(0, 0, 1, 1, konteks.RGBA, konteks.UNSIGNED_BYTE, new Uint8Array(4));
      k.dilukis = true;
      k.senyap = 0;
      return;
    }
    k.siap = true;
    siapMuat();
  });
  return null;
}
