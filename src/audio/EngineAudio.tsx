import { playerMutable } from "@/components/3d/player/state";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { dayPhase, isRaining } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { worldAudio } from "./sound";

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
    const speed = mode === "foot" ? s.footSpeed : Math.abs(s.motor.speed);
    audio.update(
      mode,
      speed,
      speed / (v?.topSpeed ?? 1),
      s.lastThrottle,
      dayPhase(worldMinutes).lampsOn,
      isRaining(settings.rainMode, worldMinutes),
    );
  });
  return null;
}
