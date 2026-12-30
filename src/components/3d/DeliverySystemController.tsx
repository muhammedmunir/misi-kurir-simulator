import { diketepikan } from "@/cabaran/asal";
import { isPallet } from "@/delivery/pallet";
import { pendingCargo } from "@/lib/delivery-system";
import { findNearbyInteractable } from "@/lib/delivery-utils";
import { useDeliveryStore } from "@/store/delivery";
import { usePentas } from "@/store/pentas";
import { useFrame } from "@react-three/fiber";
import { playerState } from "./PlayerController";

export function DeliverySystemController() {
  useFrame(() => {
    // Di pentas menu mesej dikekalkan: amaran simpanan gagal dibaca di sana.
    if (!usePentas.getState().aktif && !diketepikan()) useDeliveryStore.getState().tick(Date.now());

    const { playerPos, zones, session, setNearbyZone } = useDeliveryStore.getState();
    if (!playerPos) return;
    const dok = !playerState.isOnFoot() || pendingCargo(session).some(isPallet);
    setNearbyZone(findNearbyInteractable(playerPos, zones, dok));
  });

  return null;
}
