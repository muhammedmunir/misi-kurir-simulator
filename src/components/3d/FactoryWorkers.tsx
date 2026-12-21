import { palletsAt } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import type { DeliveryZone } from "@/types/delivery";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { Suspense } from "react";
import { CharacterGLB } from "./CharacterGLB";

function DockWorker({ zone }: { zone: DeliveryZone }) {
  const needed = useDeliveryStore((s) => palletsAt(s.session, zone).length > 0);
  if (!needed) return null;
  return (
    <Suspense fallback={null}>
      <group
        name={`dock-worker-${zone.id}`}
        position={[zone.position.x + 6, 0.04, zone.position.z + 2]}
        rotation-y={Math.PI}
      >
        <CharacterGLB model="courier" characterSet="realistik" dockWorker clip="idle" timeScale={0.63} />
      </group>
    </Suspense>
  );
}

export function FactoryWorkers() {
  return INDUSTRIAL_ZONES.map((zone) => <DockWorker key={zone.id} zone={zone} />);
}
