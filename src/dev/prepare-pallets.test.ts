import { performInteract } from "@/components/3d/player/interact";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { expect, it, vi } from "vitest";
import { createTestApi } from "./test-api";

it("membenarkan pemain terus masuk lori selepas palet disediakan di dok", () => {
  const originalWorld = getWorldState();
  const originalDelivery = useDeliveryStore.getState();
  const originalGame = useGameStateStore.getState();
  const clock = vi.spyOn(Date, "now").mockReturnValue(10_000);
  try {
    originalGame.createNewGame("Kurier Ujian");
    const api = createTestApi();
    api.preparePallets("zone-industri-1", 3);

    expect(api.state()).toMatchObject({ onFoot: true, nearbyZoneId: "zone-industri-1" });
    performInteract();
    expect(api.state().onFoot).toBe(false);
  } finally {
    clock.mockRestore();
    restoreWorld(originalWorld);
    useDeliveryStore.setState(originalDelivery);
    useGameStateStore.setState(originalGame);
  }
});
