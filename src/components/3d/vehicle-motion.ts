import { useGameStateStore } from "@/store/gamestate";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { readInput } from "./player/input";
import { playerState } from "./player/world-state";
import { lampShader } from "./vehicle-parts";

export function useVehicleLights() {
  const lit = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const lights = useMemo(() => {
    const brake = { value: 0 };
    const night = { value: 0 };
    return { brake, night, compile: lampShader(brake, night) };
  }, []);
  useFrame(() => {
    const riding = !playerState.isOnFoot();
    const input = riding ? readInput() : null;
    lights.brake.value = Number(
      input !== null && (input.brake || (Math.abs(input.forward) > 0.15 && input.forward * playerState.getSpeed() < 0)),
    );
    lights.night.value = Number(riding && lit);
  });
  return lights.compile;
}
