import { useOnlineWorld } from "@/lib/online-world";
import { useGameStateStore } from "@/store/gamestate";
import { batalMuat, langkahMuat, membantu, mulaPunggah } from "@/warehouse/muat-gudang";
import { nomborTahap } from "@/warehouse/naik-gudang";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect } from "react";
import { AlatGudang } from "./AlatGudang";
import { PekerjaRingkas } from "./PekerjaRingkas";
import { useCharacterSet } from "./character-style";
import { playerMutable } from "./player/state";
import { RUPA_BAHARU } from "./rupa";

const PekerjaGudang = lazy(() => import("./realistik/PekerjaGudang"));

/** Masa memuat berjalan bersama permainan walaupun model pekerja belum dimuat turun. */
function JamMuat() {
  useEffect(() => batalMuat, []);
  useFrame((_, dt) => {
    if (playerMutable.onFoot && !playerMutable.transition) mulaPunggah(Date.now());
    langkahMuat(Math.min(dt, 0.1), playerMutable.onFoot && membantu(playerMutable.pos));
  });
  return null;
}

/** Perabot dan pekerja mengikut tahap naik taraf gudang; solo sahaja. */
export function GudangPekerja() {
  const online = useOnlineWorld((s) => s.active);
  const tahap = useGameStateStore((s) => nomborTahap(s.player));
  const realistik = useCharacterSet((s) => s.id === "realistik");
  if (online || !tahap) return null;
  const orang = Math.min(2, tahap);
  return (
    <>
      <JamMuat />
      <AlatGudang tahap={tahap} />
      <Suspense fallback={null}>
        {RUPA_BAHARU && realistik ? <PekerjaGudang orang={orang} /> : <PekerjaRingkas orang={orang} />}
      </Suspense>
    </>
  );
}
