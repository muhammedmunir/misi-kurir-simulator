import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { MeshStandardMaterial } from "three";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { buildScooter } from "./scooter-geometry";
import { isScooterRidden } from "./scooter-ride";

/** Aset lama kekal dalam edaran bersama notis CC-BY-4.0. */
export const SCOOTER_URL = "/models/scooter/delivery-scooter.glb";

const BODY_PAINT: Partial<Record<string, string>> = {
  "e-moto-pantas": "#137e83",
  "e-moto-prestasi": "#7561aa",
  "kapcai-110": "#a33c28",
  "motor-150": "#254e8e",
  "sport-250": "#d38c22",
};

export function ScooterGLB() {
  const id = useGameStateStore((s) => s.activeVehicleId);
  const paint = BODY_PAINT[id] ?? "#17816d";
  const petrol = modelOf(id)?.energy === "petrol";
  const lightsOn = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const geometry = useMemo(() => buildScooter(paint, petrol), [paint, petrol]);
  const head = useRef<MeshStandardMaterial>(null);
  const tail = useRef<MeshStandardMaterial>(null);
  useFrame(() => {
    const level = lightsOn && isScooterRidden() ? 1.6 : 0;
    if (head.current) head.current.emissiveIntensity = level;
    if (tail.current) tail.current.emissiveIntensity = level;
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
        <meshStandardMaterial vertexColors roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, 0.72, -0.634]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.024, 12]} />
        <meshStandardMaterial ref={tail} color="#9e2522" emissive="#ff3823" emissiveIntensity={0} />
      </mesh>
      <group name="scooter-steering" position-z={RIDER_STEER_PIVOT_Z}>
        <mesh geometry={geometry.steering} castShadow>
          <meshStandardMaterial vertexColors roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.89, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.025, 12]} />
          <meshStandardMaterial ref={head} color="#cbbd96" emissive="#ffe3b5" emissiveIntensity={0} />
        </mesh>
      </group>
    </group>
  );
}
