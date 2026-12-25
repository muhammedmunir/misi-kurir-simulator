import { completeHandover } from "@/delivery/handover";
import { createPacket, transition } from "@/delivery/packet";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { expect, it } from "vitest";
import { mudahPecah, pecahkan } from "./mudah-pecah";

const parsel = (id: string): Packet =>
  (["sorting", "ready_to_dispatch", "loaded", "in_transit", "out_for_delivery"] as const).reduce(
    (p, s) => transition(p, s, "ujian", 1),
    createPacket({
      id,
      trackingNumber: `MK-${id}`,
      senderAddress: "Gudang",
      receiverName: "Aminah",
      receiverAddress: "Jalan 1",
      areaCode: "1",
      weight: 1,
      volume: 1,
      now: 1,
    }),
  );
const idPecah = Array.from({ length: 200 }, (_, i) => `p-${i}`).find((id) => mudahPecah({ id })) as string;

it("kira-kira satu dalam tujuh parsel biasa mudah pecah, dan jawapannya tetap", () => {
  const n = Array.from({ length: 7000 }, (_, i) => mudahPecah({ id: `pkt-${i}` })).filter(Boolean).length;
  expect(n).toBeGreaterThan(800);
  expect(n).toBeLessThan(1200);
  expect(mudahPecah({ id: idPecah, bulk: true })).toBe(false);
  expect(mudahPecah({ id: idPecah, pallet: true })).toBe(false);
});

it("hanya parsel mudah pecah yang sedang dibawa rosak, dan hanya sekali", () => {
  const biasa = Array.from({ length: 50 }, (_, i) => `q-${i}`).find((id) => !mudahPecah({ id })) as string;
  const satu = pecahkan([parsel(idPecah), parsel(biasa), { ...parsel(idPecah), status: "delivered" }]);
  expect(satu.bilangan).toBe(1);
  expect(satu.cargo.map((p) => !!p.pecah)).toEqual([true, false, false]);
  expect(pecahkan(satu.cargo).bilangan).toBe(0);
});

it("parsel pecah dibayar separuh", () => {
  const serah = (p: Packet) => {
    const session = {
      phase: "delivering",
      inbound: [],
      cargo: [p],
      targets: {},
      manifest: { id: "m", packets: [p.id], status: "open" },
      tally: { earned: 0, xp: 0 },
      handover: { packetId: p.id, zoneId: "zone-delivery-1", proofTaken: true, codCollected: false, mood: "home" },
    } as unknown as DeliverySession;
    return completeHandover(session, 5, { rng: () => 0.5 } as Parameters<typeof completeHandover>[2]).result;
  };
  const penuh = serah(parsel(idPecah));
  const pecah = serah({ ...parsel(idPecah), pecah: true });
  expect(penuh.action).toBe("deliver");
  expect(pecah.reward).toBeCloseTo((penuh.reward ?? 0) / 2, 1);
  expect(pecah.message).toContain("parsel pecah");
});
