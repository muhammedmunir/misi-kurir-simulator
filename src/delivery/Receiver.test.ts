import { createPacket } from "@/delivery/packet";
import { DELIVERY_ZONES, createSession } from "@/lib/delivery-system";
import type { Packet } from "@/types/game";
import { generateInbound } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";
import { visibleBulkWorkers, visiblePendingReceivers } from "./Receiver";

const spots = [
  { id: "zone-delivery-1", x: 27, z: 36, model: "receiverF" as const },
  { id: "zone-delivery-2", x: 2, z: 0, model: "receiverM" as const },
  { id: "zone-delivery-3", x: 45.01, z: 0, model: "receiverF" as const },
  { id: "zone-delivery-4", x: 4, z: 0, model: "receiverM" as const },
];
const here = { x: 0, z: 0 };

describe("penerima paket aktif", () => {
  it("memerlukan paket belum diserah dan jarak tidak melebihi 45 m", () => {
    const session = createSession();
    let nextId = 0;
    const batch = generateInbound(
      3,
      [DELIVERY_ZONES[1]],
      "Gudang",
      {
        createId: () => `paket-${++nextId}`,
        createTrackingNumber: () => `MSK-${nextId}`,
        rng: () => 0.5,
      },
      0,
    );
    session.phase = "delivering";
    session.targets = Object.fromEntries(batch.packets.map((packet, i) => [packet.id, spots[i].id]));
    session.cargo = batch.packets.map((packet, i) => ({
      ...packet,
      status: i === 1 ? "delivered" : "out_for_delivery",
    }));
    expect(visiblePendingReceivers(spots, here, session)).toEqual(["zone-delivery-1"]);
    expect(visiblePendingReceivers(spots, here, { ...session, phase: "returning" })).toEqual([]);
    expect(visiblePendingReceivers(spots, here, createSession())).toEqual([]);
  });
});

function packet(id: string, status: Packet["status"], bulk = false): Packet {
  return {
    ...createPacket({
      id,
      trackingNumber: `MSK-${id}`,
      senderAddress: "Gudang",
      receiverName: "Siti",
      receiverAddress: "Premis",
      areaCode: "industri",
      weight: 30,
      volume: 80,
      now: 0,
    }),
    status,
    bulk,
  };
}

describe("pekerja pukal (Pelan 042)", () => {
  it("pekerja hanya muncul dalam jarak dan hanya bila ada kotak pukal belum diserah untuk zon itu", () => {
    const industri = DELIVERY_ZONES.find((z) => z.areaCode === "industri");
    if (!industri) throw new Error("zon industri tiada dalam DELIVERY_ZONES");
    const spots = [{ id: industri.id, x: industri.position.x, z: industri.position.z - 1.5 }];
    const near = { x: industri.position.x, z: industri.position.z };
    const far = { x: near.x + 100, z: near.z };
    const session = createSession();
    session.phase = "delivering";
    const withBulk = {
      ...session,
      targets: { "kotak-1": industri.id },
      cargo: [packet("kotak-1", "out_for_delivery", true)],
    };
    expect(visibleBulkWorkers(spots, near, withBulk)).toEqual([industri.id]);
    // Jarak melebihi 45 m: tidak muncul.
    expect(visibleBulkWorkers(spots, far, withBulk)).toEqual([]);
    // Fasa bukan delivering: tidak muncul.
    expect(visibleBulkWorkers(spots, near, { ...withBulk, phase: "idle" })).toEqual([]);
    // Kotak sudah diserah: tidak muncul.
    const done = { ...withBulk, cargo: [packet("kotak-1", "delivered", true)] };
    expect(visibleBulkWorkers(spots, near, done)).toEqual([]);
    // Parsel biasa ke zon sama: pekerja tidak muncul.
    const biasa = { ...withBulk, cargo: [packet("kotak-1", "out_for_delivery", false)] };
    expect(visibleBulkWorkers(spots, near, biasa)).toEqual([]);
  });
});
