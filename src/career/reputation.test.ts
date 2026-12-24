import { createPacket } from "@/delivery/packet";
import { startAutosave } from "@/save/autosave";
import type { SaveBackend } from "@/save/backend";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { afterEach, beforeEach, expect, it } from "vitest";

function makeBackend(): SaveBackend {
  let latest: unknown = null;
  return {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = null;
    },
  };
}

function setupDelivery(
  zone = SHOP,
  rngValues: number[] = [0.5],
  nextCustomer?: "home" | "absent" | "neighbour" | "refuse",
): DeliverySession {
  const deps = testDeps(rngValues);
  const session = deliveringTo([zone]);
  useDeliveryStore.setState({ deps, session: { ...session, nearbyZone: zone } });
  if (nextCustomer) {
    useDeliveryStore.setState({ nextCustomer });
  }
  return session;
}

function player() {
  const p = useGameStateStore.getState().player;
  if (!p) throw new Error("Pemain ujian tiada");
  return p;
}

beforeEach(() => {
  useGameStateStore.getState().createNewGame("Kurir Ujian");
  useDeliveryStore.getState().reset();
});

afterEach(() => {
  useDeliveryStore.getState().reset();
  useGameStateStore.getState().resetGame();
});

it("serahan ke rumah (home): statistik dan reputasi dalam stor", () => {
  const before = player();
  setupDelivery(SHOP, [0.5], "home");

  const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
  expect(interactResult.result?.action).toBe("open_handover");
  useDeliveryStore.getState().takeProof();
  useDeliveryStore.getState().confirmHandover(1000);

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries + 1);
  expect(after.failedDeliveries).toBe(before.failedDeliveries);
  expect(after.reputation).toBe(before.reputation + 2);
});

it("serahan titip (absent + jiran): statistik dan reputasi dalam stor", () => {
  const before = player();
  setupDelivery(SHOP, [0.2], "absent");

  const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
  expect(interactResult.result?.action).toBe("open_handover");
  expect(useDeliveryStore.getState().session.handover?.neighbourAvailable).toBe(true);
  useDeliveryStore.getState().confirmHandover(1000);

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries + 1);
  expect(after.reputation).toBe(before.reputation + 1);
});

it("penerima tiada (absent tanpa jiran): gagal, reputasi 0", () => {
  const before = player();
  setupDelivery(SHOP, [0.9], "absent");

  const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
  expect(interactResult.result?.action).toBe("open_handover");
  expect(useDeliveryStore.getState().session.handover?.neighbourAvailable).toBe(false);
  useDeliveryStore.getState().reportAbsent(1000);

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries);
  expect(after.failedDeliveries).toBe(before.failedDeliveries + 1);
  expect(after.reputation).toBe(before.reputation);
});

it("parkir luar kotak pada alamat serahan: home +2 -2 = 0 reputasi", () => {
  const before = player();
  const session = deliveringTo([SHOP]);
  const deps = testDeps([0.5]);
  useDeliveryStore.setState({
    deps,
    session: { ...session, nearbyZone: SHOP, lastParking: { zoneId: SHOP.id, proper: false } },
    nextCustomer: "home",
  });

  const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
  expect(interactResult.result?.action).toBe("open_handover");
  useDeliveryStore.getState().takeProof();
  useDeliveryStore.getState().confirmHandover(1000);

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries + 1);
  expect(after.reputation).toBe(before.reputation);
});

it.each(["tiada handover", "paket tiada dalam cargo"])(
  "reportAbsent: %s tidak mengubah sesi atau statistik",
  (kind) => {
    const before = player();
    setupDelivery(SHOP, [0.9], "absent");
    if (kind === "paket tiada dalam cargo") {
      const store = useDeliveryStore.getState();
      expect(store.interact(1000, { onFoot: true }).result?.action).toBe("open_handover");
      useDeliveryStore.setState(({ session }) => ({ session: { ...session, cargo: [] } }));
    }
    const { session, reportAbsent } = useDeliveryStore.getState();
    reportAbsent(1000);
    expect(player()).toEqual(before);
    expect(useDeliveryStore.getState().session).toBe(session);
  },
);

it("pratonton penerima tiada dan Batal tidak mengubah sesi atau statistik", () => {
  const before = player();
  const zone = useDeliveryStore.getState().zones.find((z) => z.id === SHOP.id);
  if (!zone) throw new Error("Zon ujian tiada");
  const packet = createPacket({
    id: "preview-handover",
    trackingNumber: "PRATONTON",
    senderAddress: "Gudang",
    receiverName: zone.name,
    receiverAddress: zone.name,
    areaCode: zone.areaCode ?? "",
    weight: 1,
    volume: 1,
    now: Date.now(),
  });
  setupDelivery(SHOP, [0.9], "absent");
  expect(useDeliveryStore.getState().interact(1000, { onFoot: true }).result?.action).toBe("open_handover");
  const { session } = useDeliveryStore.getState();
  useDeliveryStore.setState({
    handoverPreview: {
      zone,
      packet,
      handover: { zoneId: zone.id, packetId: packet.id, proofTaken: false, mood: "absent" },
    },
  });
  expect(useDeliveryStore.getState().handoverPreview).toBeDefined();

  useDeliveryStore.getState().reportAbsent(1000);
  expect(player()).toEqual(before);
  expect(useDeliveryStore.getState().session).toBe(session);
  useDeliveryStore.getState().cancelHandover();
  expect(useDeliveryStore.getState().handoverPreview).toBeUndefined();
  expect(useDeliveryStore.getState().session).toBe(session);

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries);
  expect(after.failedDeliveries).toBe(before.failedDeliveries);
  expect(after.reputation).toBe(before.reputation);
});

it("batal serah terima (cancelHandover) tidak mengubah statistik", () => {
  const before = player();
  setupDelivery(SHOP, [0.5], "home");

  const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
  expect(interactResult.result?.action).toBe("open_handover");
  expect(useDeliveryStore.getState().session.handover).not.toBeNull();

  useDeliveryStore.getState().cancelHandover();
  expect(useDeliveryStore.getState().session.handover).toBeNull();

  const after = player();
  expect(after.totalDeliveries).toBe(before.totalDeliveries);
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries);
  expect(after.failedDeliveries).toBe(before.failedDeliveries);
  expect(after.reputation).toBe(before.reputation);
});

it("serahan melalui stor + simpanan (startAutosave): reputasi dalam simpanan terakhir", async () => {
  const before = player();
  const backend = makeBackend();
  const stop = startAutosave(backend);

  try {
    setupDelivery(SHOP, [0.5], "home");

    const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
    expect(interactResult.result?.action).toBe("open_handover");
    useDeliveryStore.getState().takeProof();
    useDeliveryStore.getState().confirmHandover(1000);

    const after = player();
    const expectedReputation = before.reputation + 2;
    expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
    expect(after.successfulDeliveries).toBe(before.successfulDeliveries + 1);
    expect(after.reputation).toBe(expectedReputation);

    const saved = (await backend.read()) as { player?: Record<string, unknown> } | null;
    expect(saved).not.toBeNull();
    expect(saved?.player).toMatchObject({
      totalDeliveries: before.totalDeliveries + 1,
      successfulDeliveries: before.successfulDeliveries + 1,
      reputation: expectedReputation,
    });
  } finally {
    stop();
  }
});

it("serahan gagal (reportAbsent) + simpanan: gagal dalam simpanan terakhir", async () => {
  const before = player();
  const backend = makeBackend();
  const stop = startAutosave(backend);

  try {
    setupDelivery(SHOP, [0.9], "absent");

    const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
    expect(interactResult.result?.action).toBe("open_handover");
    useDeliveryStore.getState().reportAbsent(1000);

    const after = player();
    const expectedFailed = before.failedDeliveries + 1;
    expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
    expect(after.failedDeliveries).toBe(expectedFailed);
    expect(after.reputation).toBe(before.reputation);

    const saved = (await backend.read()) as { player?: Record<string, unknown> } | null;
    expect(saved).not.toBeNull();
    expect(saved?.player).toMatchObject({
      totalDeliveries: before.totalDeliveries + 1,
      failedDeliveries: expectedFailed,
      reputation: before.reputation,
    });
  } finally {
    stop();
  }
});

it("serahan parkir luar kotak + simpanan: reputasi 0 dalam simpanan", async () => {
  const before = player();
  const backend = makeBackend();
  const stop = startAutosave(backend);

  try {
    const session = deliveringTo([SHOP]);
    const deps = testDeps([0.5]);
    useDeliveryStore.setState({
      deps,
      session: { ...session, nearbyZone: SHOP, lastParking: { zoneId: SHOP.id, proper: false } },
      nextCustomer: "home",
    });

    const interactResult = useDeliveryStore.getState().interact(1000, { onFoot: true });
    expect(interactResult.result?.action).toBe("open_handover");
    useDeliveryStore.getState().takeProof();
    useDeliveryStore.getState().confirmHandover(1000);

    const after = player();
    expect(after.totalDeliveries).toBe(before.totalDeliveries + 1);
    expect(after.reputation).toBe(before.reputation);

    const saved = (await backend.read()) as { player?: Record<string, unknown> } | null;
    expect(saved).not.toBeNull();
    expect(saved?.player).toMatchObject({
      totalDeliveries: before.totalDeliveries + 1,
      successfulDeliveries: before.successfulDeliveries + 1,
      reputation: before.reputation,
    });
  } finally {
    stop();
  }
});

it.each([
  ["home", 0.9],
  ["absent", 0.2],
] as const)("reportAbsent semasa %s dengan orang menunggu: gagal tanpa ganjaran reputasi", (mood, rng) => {
  const before = player();
  setupDelivery(SHOP, [rng], mood);
  const store = useDeliveryStore.getState();
  store.interact(1000, { onFoot: true });
  store.reportAbsent(1000);
  expect(player()).toMatchObject({ failedDeliveries: before.failedDeliveries + 1, reputation: before.reputation });
  expect(useDeliveryStore.getState().session.interactionMessage).not.toContain("reputasi");
});

it("punggah palet: setiap palet satu serahan, hasil sekali, dan rekod parkir lama tidak menghukum", () => {
  const before = player();
  const [kilang] = INDUSTRIAL_ZONES;
  const session = deliveringTo([kilang, kilang, kilang]);
  useDeliveryStore.setState({
    deps: testDeps([0]),
    session: {
      ...session,
      cargo: session.cargo.map((p) => ({ ...p, pallet: true })),
      carry: [],
      nearbyZone: kilang,
      lastParking: { zoneId: kilang.id, proper: false },
    },
  });
  const { result } = useDeliveryStore.getState().interact(3000, { onFoot: false, vehicle: "lori" });
  expect(result?.action).toBe("deliver");
  const after = player();
  expect(after.successfulDeliveries).toBe(before.successfulDeliveries + 3);
  expect(after.totalDeliveries).toBe(before.totalDeliveries + 3);
  expect(after.hasilSerahan).toBeCloseTo(result?.reward ?? 0);
  expect(after.reputation).toBe(before.reputation + 2);
});
