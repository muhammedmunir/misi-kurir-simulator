/**
 * Pelan 052b-D: createNewGame kini mengosongkan sesi penghantaran (kurier baharu
 * tidak mewarisi parsel lama). enterOnlineWorld memanggil createNewGame, jadi
 * ujian ini mengesahkan snapshot solo diambil SEBELUM reset dan sesi solo
 * pulih sepenuhnya selepas leaveOnlineWorld.
 */
import { enterOnlineWorld, leaveOnlineWorld, useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { SCOOTER_ID } from "@/vehicles/catalog";
import { afterEach, describe, expect, it } from "vitest";

describe("sesi solo pulih selepas dunia online", () => {
  afterEach(() => {
    if (useOnlineWorld.getState().active) leaveOnlineWorld();
    useGameStateStore.setState({ player: null });
    useDeliveryStore.getState().reset();
  });

  it("sesi penghantaran solo kekal walaupun enterOnlineWorld mencipta kurier baharu", () => {
    useGameStateStore.getState().createNewGame("Solo");
    useDeliveryStore.setState({ session: { ...deliveringTo([SHOP]) } });
    const sessionBefore = JSON.stringify(useDeliveryStore.getState().session);
    expect(sessionBefore).toContain("pkt-0"); // sesi solo ada parsel

    expect(enterOnlineWorld(SCOOTER_ID)).toBe(true);
    // Dunia online bermula dengan sesi sendiri, bukan sesi solo.
    expect(JSON.stringify(useDeliveryStore.getState().session)).not.toBe(sessionBefore);

    leaveOnlineWorld();
    expect(JSON.stringify(useDeliveryStore.getState().session)).toBe(sessionBefore);
    expect(useGameStateStore.getState().player?.name).toBe("Solo");
    expect(useOnlineWorld.getState()).toMatchObject({ active: false, vehicleId: null });
  });

  it("kurier baharu solo tidak mewarisi parsel kurier lama", () => {
    useGameStateStore.getState().createNewGame("Lama");
    useDeliveryStore.setState({ session: { ...deliveringTo([SHOP]) } });
    expect(JSON.stringify(useDeliveryStore.getState().session)).toContain("pkt-0");

    useGameStateStore.getState().createNewGame("Baharu");
    const session = useDeliveryStore.getState().session;
    expect(session.cargo).toHaveLength(0);
    expect(session.inbound).toHaveLength(0);
    expect(useGameStateStore.getState().player?.name).toBe("Baharu");
  });
});
