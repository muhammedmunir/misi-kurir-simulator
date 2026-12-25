/** Binaan acara di Dataran. Setiap barang yang sampai menghidupkan satu bahagian, semasa pemain melihatnya. */
import { DATARAN, acaraKini, kemajuanAcara } from "@/acara/acara";
import { useGameStateStore } from "@/store/gamestate";
import { dayPhase } from "@/world/daytime";
import type { Musim } from "@/world/musim";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils } from "three";
import { buatDataran } from "./dataran";
import { buangPelanggar, tambahPelanggar } from "./player/colliders";
import { surfaceLift } from "./surface-lift";

const TAPAK = 1.75;
const KOTAK = [{ minX: DATARAN.x - TAPAK, maxX: DATARAN.x + TAPAK, minZ: DATARAN.z - TAPAK, maxZ: DATARAN.z + TAPAK }];
/** Lampu baharu menunggu sehingga pemain cukup dekat untuk melihatnya menyala. */
const JARAK_LIHAT = 40;
const LAMA_PERCIK = 5;

function Binaan({ musim }: { musim: Musim }) {
  const { jejaring, seragam } = useMemo(() => buatDataran(musim), [musim]);
  const mula = useRef(false);
  const percik = useRef(LAMA_PERCIK);
  useEffect(() => {
    tambahPelanggar(KOTAK);
    return () => {
      buangPelanggar(KOTAK);
      jejaring.geometry.dispose();
      jejaring.material.dispose();
    };
  }, [jejaring]);
  useFrame(({ camera }, dt) => {
    const { career, worldMinutes, settings } = useGameStateStore.getState();
    const { siap, tamat } = kemajuanAcara(career, musim);
    const { nyala, bintang, percik: letup, masa, malam } = seragam;
    jejaring.position.set(DATARAN.x, surfaceLift(DATARAN.x, DATARAN.z), DATARAN.z);
    malam.value = 1 - MathUtils.smoothstep(dayPhase(worldMinutes).sun, 0.05, 0.6);
    if (!settings.reducedMotion) masa.value += dt;
    const lihat = Math.hypot(camera.position.x - DATARAN.x, camera.position.z - DATARAN.z) < JARAK_LIHAT;
    if (!mula.current || siap.length < nyala.value) {
      mula.current = true;
      nyala.value = siap.length;
      bintang.value = tamat ? 1 : 0;
    } else if (lihat) {
      nyala.value = Math.min(siap.length, nyala.value + dt * 1.1);
      if (tamat && bintang.value === 0 && !settings.reducedMotion) percik.current = 0;
      bintang.value = tamat ? Math.min(1, bintang.value + dt * 1.4) : 0;
    }
    percik.current = Math.min(LAMA_PERCIK, percik.current + dt);
    letup.value = percik.current < LAMA_PERCIK ? Math.max(1e-4, percik.current / LAMA_PERCIK) : 0;
  });
  return <primitive object={jejaring} />;
}

export function DataranAcara() {
  const musim = acaraKini()?.musim;
  return musim ? <Binaan musim={musim} /> : null;
}
