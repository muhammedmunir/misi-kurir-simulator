import { performInteract } from "@/components/3d/player/interact";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { useDeliveryStore } from "@/store/delivery";
import { afterEach, expect, it } from "vitest";
import { createTestApi } from "./test-api";

const originalWorld = getWorldState();
const originalDelivery = useDeliveryStore.getState();

afterEach(() => {
  restoreWorld(originalWorld);
  useDeliveryStore.setState(originalDelivery);
});

it("menaiki kenderaan sejurus selepas berpindah dari gudang, sebelum bingkai seterusnya", () => {
  const delivery = useDeliveryStore.getState();
  const pickup = delivery.zones.find((zone) => zone.id === "zone-pickup-1");
  if (!pickup) throw new Error("Zon gudang tiada");
  delivery.reset();
  delivery.setPlayerPosition(pickup.position);
  delivery.setNearbyZone(pickup);

  restoreWorld({ pos: pickup.position, onFoot: true, motor: { x: 2, z: -65, heading: 0 } });
  createTestApi().goToMotor();
  performInteract();

  expect(getWorldState().onFoot).toBe(false);
  expect(useDeliveryStore.getState().session.panelOpen).toBe(false);
});

it("mengekalkan interaksi gudang jika kenderaan diparkir dalam zon gudang", () => {
  const delivery = useDeliveryStore.getState();
  const pickup = delivery.zones.find((zone) => zone.id === "zone-pickup-1");
  if (!pickup) throw new Error("Zon gudang tiada");
  delivery.reset();

  restoreWorld({ pos: pickup.position, onFoot: true, motor: { ...pickup.position, heading: 0 } });
  createTestApi().goToMotor();
  performInteract();

  expect(useDeliveryStore.getState().session.panelOpen).toBe(true);
});
