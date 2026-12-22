import { useRef } from "react";
import type { Group } from "three";
import { useNearVisibility } from "./near-visibility";
import { RUPA_BAHARU } from "./rupa";

const ORIGIN = [{ x: 4, z: -4 }];

export function HUD3D() {
  const group = useRef<Group>(null);
  useNearVisibility(group, ORIGIN);
  if (RUPA_BAHARU) return null;
  return (
    <group ref={group}>
      {/* Compass */}
      <mesh position={[4, 6, -4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
    </group>
  );
}
