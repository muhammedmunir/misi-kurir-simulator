import { useGameStateStore } from "@/store/gamestate";
/** Tiga mercu tanda sudut bergambar. Rupa realistik melukis strukturnya bersama bangunan lain; di sini seninya. */
import { dayPhase } from "@/world/daytime";
import { SUDUT_FOTO } from "@/world/sudut-foto";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { MathUtils } from "three";
import { RUPA_BAHARU } from "./rupa";
import { buatSudut } from "./sudut-foto";
import { surfaceLift } from "./surface-lift";

/** Rupa ringan mempunyai bajet lukisan yang ketat dan kabus yang lebih dekat. */
const JAUH = RUPA_BAHARU ? 1 : 0.5;

export function SudutFoto() {
  const alat = useMemo(() => buatSudut(!RUPA_BAHARU), []);
  useEffect(() => alat.buang, [alat]);
  useFrame(({ camera }) => {
    const { worldMinutes } = useGameStateStore.getState();
    alat.malam.value = 1 - MathUtils.smoothstep(dayPhase(worldMinutes).sun, 0.05, 0.6);
    SUDUT_FOTO.forEach((s, i) => {
      alat.kumpulan[i].position.set(s.x, surfaceLift(s.x, s.z), s.z);
      alat.kumpulan[i].visible = Math.hypot(camera.position.x - s.x, camera.position.z - s.z) < s.nampak * JAUH;
    });
    alat.putarJarum(worldMinutes);
  });
  return <primitive object={alat.akar} />;
}
