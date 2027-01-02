import { PALANG, batalTunda, lajuTunda, tempatLori, tunda, useTunda } from "@/bengkel/tunda";
import { useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import { useCharacterSet } from "./character-style";
import { buatPameranRingan } from "./pameran-ringan";
import { RUPA_BAHARU } from "./rupa";
import { surfaceLift } from "./surface-lift";

const KenderaanJauh = lazy(() => import("./realistik/KenderaanJauh"));
const legap = () => 1;

function LoriRingan() {
  const lori = useMemo(() => {
    const k = buatPameranRingan();
    k.tukar("lori-kargo");
    return k;
  }, []);
  useEffect(() => () => lori.buang(), [lori]);
  return <primitive object={lori.mesh} />;
}

function Lori() {
  const akar = useRef<Group>(null);
  const badan = useRef<Group>(null);
  const palang = useRef<Mesh>(null);
  const baharu = useCharacterSet((s) => s.id === "realistik") && RUPA_BAHARU;
  tunda.lantai = baharu ? 1.0944 : 0.89;
  useFrame(() => {
    const { jalur } = useTunda.getState();
    const g = akar.current;
    if (!g) return;
    g.visible = jalur !== null;
    if (!jalur) return;
    const { x, z } = tempatLori(jalur);
    g.position.set(x, surfaceLift(x, z), z);
    g.rotation.y = jalur.heading;
    if (!tunda.sedia)
      badan.current?.traverseVisible((o) => {
        if ((o as Mesh).isMesh) tunda.sedia = true;
      });
    if (palang.current)
      palang.current.visible = tunda.sedia && isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
  });
  return (
    <group ref={akar} name="lori-raju" visible={false}>
      <group ref={badan}>
        {baharu ? <KenderaanJauh kind="lori" getOpacity={legap} getSpeed={lajuTunda} /> : <LoriRingan />}
      </group>
      <mesh ref={palang} position={[0, 0.52, -3.25 - PALANG / 2]} rotation-x={Math.PI / 2} visible={false} castShadow>
        <cylinderGeometry args={[0.035, 0.035, PALANG + 0.3, 8]} />
        <meshStandardMaterial color="#d9a514" roughness={0.5} metalness={0.3} />
      </mesh>
    </group>
  );
}

/** Lori Raju semasa adegan menunda. Modelnya disediakan sebaik sahaja panel bantuan dibuka. */
export function LoriRaju() {
  const menunda = useTunda((s) => s.jalur !== null);
  const panel = useTempat((s) => s.buka?.jenis === "bantuan");
  useEffect(() => {
    tunda.pentas = true;
    return () => {
      tunda.pentas = false;
      batalTunda();
    };
  }, []);
  return menunda || panel ? (
    <Suspense fallback={null}>
      <Lori />
    </Suspense>
  ) : null;
}
