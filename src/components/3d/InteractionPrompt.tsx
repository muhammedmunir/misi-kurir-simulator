import { useDeliveryStore } from "@/store/delivery";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { RUPA_BAHARU } from "./rupa";

export function InteractionPrompt() {
  const groupRef = useRef<Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;

    const zone = useDeliveryStore.getState().session.nearbyZone;
    groupRef.current.visible = !!zone;
    if (!zone) return;

    groupRef.current.position.x = zone.position.x;
    groupRef.current.position.y = 6;
    groupRef.current.position.z = zone.position.z;

    const t = performance.now() * 0.003;
    groupRef.current.position.y = 6 + Math.sin(t) * 0.3;
  });

  // Rupa baharu: pin destinasi dan gesaan HUD sudah menunjukkan tempat ini; hanya zon terdekat dikira.
  if (RUPA_BAHARU) return <group ref={groupRef} visible={false} />;
  return (
    <group ref={groupRef} visible={false} userData={{ noCastShadow: true }}>
      {/* Glow sphere */}
      <mesh>
        <sphereGeometry args={[0.6, 16, 16]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.8} transparent opacity={0.5} />
      </mesh>
      {/* Arrow above */}
      <mesh position={[0, 0.8, 0]}>
        <coneGeometry args={[0.3, 0.6, 8]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}
