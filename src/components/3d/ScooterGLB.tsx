import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { useCharacterSet } from "./character-style";
import { vehicleFinish } from "./finishes";
import { playerState } from "./player/world-state";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { buildScooter } from "./scooter-geometry";
import { VEHICLE_ROOT_Y } from "./scooter-layout";
import { isScooterRidden } from "./scooter-ride";
import { useVehicleLights } from "./vehicle-motion";

/** Aset lama kekal dalam edaran bersama notis CC-BY-4.0. */
export const SCOOTER_URL = "/models/scooter/delivery-scooter.glb";
export const CAT_MOTOR: Partial<Record<string, string>> = {
  "e-moto-pantas": "#137e83",
  "e-moto-prestasi": "#7561aa",
  "kapcai-110": "#a33c28",
  "motor-150": "#254e8e",
  "sport-250": "#b3202a",
};

export function ScooterGLB() {
  const id = useGameStateStore((s) => s.activeVehicleId);
  const paint = CAT_MOTOR[id] ?? "#17816d";
  const petrol = modelOf(id)?.energy === "petrol";
  const mini = useCharacterSet((s) => s.id === "mini");
  const geometry = useMemo(() => buildScooter(paint, petrol, VEHICLE_ROOT_Y, mini, id), [paint, petrol, mini, id]);
  const angle = useRef(0);
  const lights = useVehicleLights();
  function compile(s: Parameters<typeof lights>[0]) {
    lights(s);
    vehicleFinish(s);
  }
  useFrame((_, dt) => {
    const speed = playerState.getSpeed();
    if (!isScooterRidden() || !speed) return;
    angle.current = (angle.current + (speed * Math.min(dt, 0.25)) / geometry.radius) % (2 * Math.PI);
    geometry.spin(angle.current);
  });
  useEffect(
    () => () => {
      geometry.chassis.dispose();
      geometry.steering.dispose();
    },
    [geometry],
  );
  return (
    <group name={petrol ? "motor-prosedur-petrol" : "motor-prosedur-elektrik"}>
      <mesh geometry={geometry.chassis} castShadow>
        <meshStandardMaterial vertexColors roughness={0.48} metalness={0.07} onBeforeCompile={compile} />
      </mesh>
      <group name="scooter-steering" position-z={RIDER_STEER_PIVOT_Z}>
        <mesh geometry={geometry.steering} castShadow>
          <meshStandardMaterial vertexColors roughness={0.48} metalness={0.07} onBeforeCompile={compile} />
        </mesh>
      </group>
    </group>
  );
}
