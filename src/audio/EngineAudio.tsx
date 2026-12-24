import { playerMutable } from "@/components/3d/player/state";
import { onGrass } from "@/components/3d/surface-lift";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { dayPhase, isRaining } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { worldAudio } from "./sound";

const { center, width, depth } = WAREHOUSE;

export function EngineAudio() {
  useEffect(() => () => worldAudio()?.stopWorld(), []);
  useFrame(() => {
    const audio = worldAudio();
    if (!audio || document.hidden) return;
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
      isRaining(settings.rainMode, worldMinutes),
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
