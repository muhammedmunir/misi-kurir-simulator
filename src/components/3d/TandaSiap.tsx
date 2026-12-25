import { KOD_ASAL } from "@/online/gaya-topi";
import { mulaMuat, siapMuat } from "@/store/muat";
import { useProgress } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { susunShader } from "./susun-shader";
import { meshTopi } from "./topi-ringan";

/** Muat turun yang langsung tidak bergerak selama ini dianggap tersangkut. */
const HAD_SEKAT_MS = 45_000;

/** Rupa ringan siap apabila tiada muat turun berbaki dan bandar sudah benar-benar dilukis. */
export function TandaSiap() {
  const keadaan = useRef({
    siap: false,
    susun: false,
    menunggu: false,
    dilukis: false,
    senyap: 0,
    tiba: -1,
    bergerak: 0,
  });
  useEffect(() => {
    keadaan.current = {
      siap: false,
      susun: false,
      menunggu: false,
      dilukis: false,
      senyap: 0,
      tiba: -1,
      bergerak: performance.now(),
    };
    // Tiada pembersihan: kanvas yang hilang konteks tidak boleh membuka semula skrin muat di atas mesej ralat.
    mulaMuat();
  }, []);
  useFrame(({ gl, scene, camera }) => {
    const k = keadaan.current;
    if (k.siap) return;
    const { active, loaded } = useProgress.getState();
    k.senyap = active ? 0 : k.senyap + 1;
    if (loaded !== k.tiba) {
      k.tiba = loaded;
      k.bergerak = performance.now();
    }
    // Fail yang tersangkut tidak boleh menahan pemain di skrin muat.
    if (k.senyap < 3 && performance.now() - k.bergerak < HAD_SEKAT_MS) return;
    if (!k.susun) {
      // Benda di luar pandangan dan topi keledar belum pernah dilukis. Shader yang disusun semasa bermain menyekat bingkai.
      k.susun = true;
      k.menunggu = true;
      const tamat = () => {
        k.menunggu = false;
      };
      Promise.all([
        susunShader(gl, scene, camera, null, null),
        susunShader(gl, meshTopi("basikal", KOD_ASAL), camera, scene, null),
      ]).then(tamat, tamat);
    }
    if (k.menunggu) return;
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
