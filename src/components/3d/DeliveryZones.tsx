import { pendingCargo } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import type { DeliverySession } from "@/types/delivery";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { useShallow } from "zustand/react/shallow";
import { useNearVisibility } from "./near-visibility";
import { PinDestinasi } from "./pin-destinasi";
import { RUPA_BAHARU } from "./rupa";

function pendingTargetIds(s: DeliverySession): string[] {
  return pendingCargo(s).map((p) => s.targets[p.id]);
}

export function DeliveryZones() {
  const zones = useMemo(() => useDeliveryStore.getState().zones, []);
  const group = useRef<Group>(null);
  const points = useMemo(() => zones.map((zone) => ({ x: zone.position.x, z: zone.position.z })), [zones]);
  useNearVisibility(group, points);

  // Highlight every zone that still has a packet waiting to be handed over.
  const activeIds = useDeliveryStore(useShallow((s) => pendingTargetIds(s.session)));

  // Penanda navigasi tidak diperlukan dalam syot dekat serahan.
  const handingOver = useDeliveryStore((s) => Boolean(s.session.handover || s.handoverPreview));
  return (
    <group visible={!handingOver}>
      <group ref={group} userData={{ noCastShadow: true }}>
        {zones.map((zone) => {
          const isActive = activeIds.includes(zone.id);
          // Penanda hanya untuk gudang dan alamat yang masih ada parsel (seperti aplikasi kurir sebenar).
          if (zone.type === "delivery" && !isActive) return null;
          const color = zone.type === "pickup" ? "#22c55e" : isActive ? "#f59e0b" : "#3b82f6";
          const emissive = zone.type === "pickup" ? "#22c55e" : isActive ? "#f59e0b" : "#1e40af";

          return (
            <group key={zone.id} position={[zone.position.x, 0, zone.position.z]}>
              {/* Base ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
                <ringGeometry args={[2.34, 2.5, 64]} />
                <meshStandardMaterial
                  color={color}
                  emissive={emissive}
                  emissiveIntensity={isActive ? 0.6 : 0.2}
                  transparent
                  opacity={0.62}
                  depthWrite={false}
                />
              </mesh>

              {/* Beacon for active zone */}
              {isActive && RUPA_BAHARU && <PinDestinasi utama={zone.id === activeIds[0]} />}
              {isActive && !RUPA_BAHARU && (
                <mesh position={[0, 4.5, 0]}>
                  <octahedronGeometry args={[0.18]} />
                  <meshStandardMaterial
                    color="#f59e0b"
                    emissive="#f59e0b"
                    emissiveIntensity={1}
                    transparent
                    opacity={0.8}
                  />
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}
