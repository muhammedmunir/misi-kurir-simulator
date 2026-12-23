import { playerState } from "@/components/3d/player/world-state";
import { parselHarian } from "@/delivery/tamat-hari";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { tahapPulang } from "@/world/waktu-kerja";

/** Masa pulang bagi parsel yang masih dibawa, atau null jika tiada apa yang perlu dibawa balik. */
export function kiraPulang() {
  const { worldMinutes, activeVehicleId } = useGameStateStore.getState();
  const model = modelOf(activeVehicleId);
  if (!model || parselHarian(useDeliveryStore.getState().session, model.kind).length === 0) return null;
  const { x, z } = playerState.getPosition();
  const jarak = Math.abs(x - WAREHOUSE.center.x) + Math.abs(z - WAREHOUSE.center.z);
  return tahapPulang(worldMinutes, jarak, model.topSpeed);
}
