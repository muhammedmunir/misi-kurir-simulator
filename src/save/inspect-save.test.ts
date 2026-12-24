/**
 * Pelan 052b-D: inspectSave membezakan empat keadaan simpanan tanpa melempar,
 * supaya UI Permainan Baru boleh bertanya dan bukan menindih senyap-senyap.
 */
import { restoreWorld } from "@/components/3d/player/world-state";
import type { SaveBackend } from "@/save/backend";
import { inspectSave, loadSaved } from "@/save/save-game";
import { buildSave, validateSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { DESK, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { afterEach, describe, expect, it } from "vitest";

function validSave() {
  useGameStateStore.getState().createNewGame("Ali");
  restoreWorld({ pos: { x: 0, z: 0 }, onFoot: true, motor: { x: 2, z: 2, heading: 0 } });
  return JSON.parse(JSON.stringify(buildSave(1234)));
}

function backendWith(data: unknown): SaveBackend {
  return {
    read: async () => data,
    write: async () => {},
    clear: async () => {},
  };
}

afterEach(() => {
  useDeliveryStore.getState().reset();
  useGameStateStore.setState({ player: null });
});

describe("inspectSave", () => {
  it("tiada simpanan → kind tiada", async () => {
    expect(await inspectSave(backendWith(null))).toEqual({ kind: "tiada" });
  });

  it("simpanan sah → kind ok dengan nama kurier", async () => {
    expect(await inspectSave(backendWith(validSave()))).toEqual({ kind: "ok", name: "Ali" });
  });

  it("simpanan rosak → kind rosak tanpa melempar", async () => {
    const broken = { ...validSave(), player: { name: 5 } };
    expect(await inspectSave(backendWith(broken))).toEqual({ kind: "rosak" });
  });

  it("ralat membaca → kind ralat tanpa melempar", async () => {
    const broken: SaveBackend = {
      read: async () => {
        throw new Error("IDB disekat");
      },
      write: async () => {},
      clear: async () => {},
    };
    expect(await inspectSave(broken)).toEqual({ kind: "ralat" });
  });
});

describe("parsel gagal yang dipulangkan terus dari tangan", () => {
  const pulangkan = () => {
    useDeliveryStore.setState({ session: { ...deliveringTo([SHOP]), nearbyZone: SHOP }, nextCustomer: "refuse" });
    const store = useDeliveryStore.getState();
    store.interact(5000, { onFoot: true });
    store.reportAbsent(5000);
    expect(useDeliveryStore.getState().session.carry).toEqual(["pkt-0"]);
    store.setNearbyZone(DESK);
    expect(store.interact(9000, { onFoot: true }).result?.action).toBe("return_packets");
  };

  it("tangan kosong, dan simpanan selepas ringkasan ditutup boleh dibuka", () => {
    useGameStateStore.getState().createNewGame("Aminah");
    pulangkan();
    expect(useDeliveryStore.getState().session.carry).toEqual([]);
    useDeliveryStore.getState().acknowledgeSummary();
    const { session } = buildSave(1);
    expect(session.carry).toEqual([]);
    expect(validateSave(buildSave(1)).ok).toBe(true);
  });

  it("simpanan yang sudah rosak dipulihkan: hanya id tanpa kargo dibuang", async () => {
    useGameStateStore.getState().createNewGame("Aminah");
    useDeliveryStore.setState({ session: { ...deliveringTo([SHOP]), carry: ["pkt-lama", "pkt-0"] } });
    const save = structuredClone(buildSave(1));
    const semak = validateSave(save);
    expect(semak.ok && semak.save.session.carry).toEqual(["pkt-0"]);
    expect(await loadSaved(backendWith(save))).toEqual({ ok: true });
    expect(useDeliveryStore.getState().session.carry).toEqual(["pkt-0"]);
    expect(validateSave({ ...save, session: { ...save.session, carry: "pkt-0" } }).ok).toBe(false);
  });
});
