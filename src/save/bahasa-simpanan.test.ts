import { DELIVERY_ZONES, createSession } from "@/lib/delivery-system";
import { namakanSemula } from "@/save/save-game";
import type { Packet } from "@/types/game";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { migrateVehicles, newGameVehicles } from "@/vehicles/garage";
import { expect, it } from "vitest";

it("simpanan yang ditulis dalam bahasa lain dibuka dengan nama dalam bahasa semasa", () => {
  const zon = DELIVERY_ZONES[0];
  const parsel = (id: string, lain: Partial<Packet> = {}) =>
    ({ id, receiverName: "Shop", receiverAddress: "Shop", ...lain }) as Packet;
  const sesi = namakanSemula({
    ...createSession(),
    inbound: [parsel("a", { receiverName: "Aminah" }), parsel("tiada-zon")],
    cargo: [parsel("b")],
    targets: { a: zon.id, b: zon.id },
  });
  expect(sesi.inbound[0]).toMatchObject({ receiverAddress: zon.name, receiverName: "Aminah" });
  expect(sesi.inbound[1].receiverAddress).toBe("Shop");
  expect(sesi.cargo[0]).toMatchObject({ receiverAddress: zon.name, receiverName: zon.name });

  const milik = newGameVehicles().vehicles.map((v) => ({ ...v, name: "Bicycle", owned: true }));
  expect(migrateVehicles(milik).vehicles.map((v) => v.name)).toEqual(VEHICLE_CATALOG.map((m) => m.name));
});
