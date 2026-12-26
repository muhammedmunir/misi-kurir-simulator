import { playerMutable } from "@/components/3d/player/state";
import { RUPA_BAHARU } from "@/components/3d/rupa";
import { onGrass } from "@/components/3d/surface-lift";
import { radioNaik } from "@/radio/radio";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { dayPhase, hujanAir } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { worldAudio } from "./sound";

const { center, width, depth } = WAREHOUSE;

export function EngineAudio() {
  useEffect(
    () => () => {
      worldAudio()?.stopWorld();
      radioNaik(false);
    },
    [],
  );
  useFrame(() => {
    radioNaik(!playerMutable.onFoot && !playerMutable.transition && !usePentas.getState().aktif);
    const audio = worldAudio();
    if (!audio || document.hidden) return;
    // Rupa ringan berhenti melukis di belakang menu, jadi bunyi yang dimulakan di sini tidak akan dihentikan.
    if (!RUPA_BAHARU && usePentas.getState().aktif) return;
    const { activeVehicleId, worldMinutes, settings } = useGameStateStore.getState();
    const v = modelOf(activeVehicleId);
    const s = playerMutable;
    const mode =
      s.onFoot || s.transition
        ? "foot"
        : v?.kind === "basikal"
          ? "cycle"
          : v?.energy === "elektrik"
            ? "electric"
            : v?.kind === "motor"
              ? "motor"
              : "car";
    const { x, z } = mode === "foot" ? s.pos : s.motor;
    const speed = mode === "foot" ? s.footSpeed : Math.abs(s.motor.speed);
    audio.update(
      mode,
      speed,
      speed / (v?.topSpeed ?? 1),
      s.lastThrottle,
      dayPhase(worldMinutes).lampsOn,
      hujanAir(settings.rainMode, worldMinutes),
      {
        x,
        z,
        minit: worldMinutes,
        grass: mode === "foot" && onGrass(s.pos.x, s.pos.z),
        sheltered: Math.abs(s.pos.x - center.x) < width / 2 && Math.abs(s.pos.z - center.z) < depth / 2,
      },
    );
  });
  return null;
}
