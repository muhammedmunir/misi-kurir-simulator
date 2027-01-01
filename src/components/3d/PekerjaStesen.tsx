/** Pekerja stesen minyak: masanya berjalan walaupun modelnya belum dimuat turun. */
import { useOnlineWorld } from "@/lib/online-world";
import { useGameStateStore } from "@/store/gamestate";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { langkahPekerja } from "@/vehicles/pekerja-stesen";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useRef, useState } from "react";
import type { Group } from "three";
import { CharacterGLB, type Clip } from "./CharacterGLB";
import { useCharacterSet } from "./character-style";
import { kenderaanDiPam, pekerja } from "./player/aksi-stesen";
import { playerMutable } from "./player/state";
import { RUPA_BAHARU } from "./rupa";
import { surfaceLift } from "./surface-lift";
import { angleDelta } from "./world-collision";

const Realistik = lazy(() => import("./realistik/PekerjaStesenBaharu"));
const { position: TAPAK } = FUEL_STATIONS[0];
const MUAT = 90;
const LUKIS = 65;

function Ringkas() {
  const g = useRef<Group>(null);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const { x, z, arah, babak } = pekerja.orang;
    o.visible = babak !== "tiada" && Math.hypot(playerMutable.pos.x - TAPAK.x, playerMutable.pos.z - TAPAK.z) < LUKIS;
    o.position.set(TAPAK.x + x, surfaceLift(TAPAK.x + x, TAPAK.z + z), TAPAK.z + z);
    o.rotation.y += angleDelta(arah, o.rotation.y) * (1 - Math.exp(-dt * 9));
  });
  return (
    <group ref={g} name="pekerja-stesen">
      <CharacterGLB
        model="courier"
        characterSet="realistik"
        dockWorker
        pickClip={(): { clip: Clip } => ({ clip: pekerja.orang.laju > 0 ? "walk" : "idle" })}
      />
    </group>
  );
}

/** Solo sahaja: stesen ditutup di dalam bilik dalam talian. */
export function PekerjaStesen() {
  const online = useOnlineWorld((s) => s.active);
  const realistik = useCharacterSet((s) => s.id === "realistik");
  const [dekat, setDekat] = useState(false);
  useFrame((_, dt) => {
    if (online) return;
    langkahPekerja(
      pekerja.orang,
      Math.min(dt, 0.1),
      useGameStateStore.getState().worldMinutes,
      pekerja.panggil,
      kenderaanDiPam(),
    );
    const { x, z } = playerMutable.onFoot ? playerMutable.pos : playerMutable.motor;
    if (!dekat && Math.hypot(x - TAPAK.x, z - TAPAK.z) < MUAT) setDekat(true);
  });
  if (online || !dekat) return null;
  return <Suspense fallback={null}>{RUPA_BAHARU && realistik ? <Realistik /> : <Ringkas />}</Suspense>;
}
