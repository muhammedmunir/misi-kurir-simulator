import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { testDeps } from "@/test/delivery-fixtures";
import { modelOf } from "@/vehicles/catalog";
import { expect, it } from "vitest";
import { PALLET_VOLUME, PALLET_WEIGHT, generatePalletInbound, isPallet, palletBatchFor } from "./pallet";

it("menjana palet prabayar dengan dua gulungan RNG setiap palet", () => {
  const zone = { ...DELIVERY_ZONES[1], name: "Kilang Ujian" };
  const deps = testDeps();
  let rolls = 0;
  deps.rng = () => (rolls++ % 2 === 0 ? 0 : 0.99);
  const result = generatePalletInbound(2, [zone], "Gudang", deps, 1000);
  expect(rolls).toBe(4);
  expect(result.packets.filter(isPallet)).toHaveLength(2);
  for (const p of result.packets) {
    expect(p).toMatchObject({ receiverName: zone.name, paymentMethod: "prepaid", codAmount: 0, status: "received" });
    expect(result.targets[p.id]).toBe(zone.id);
  }
});

it("mengehadkan saiz kumpulan lori mengikut isi padu dan berat maksimum", () => {
  const lori = modelOf("lori-kargo");
  if (!lori) throw new Error("Lori tiada");
  const n = palletBatchFor(lori);
  expect(n).toBeGreaterThanOrEqual(4);
  expect(n * PALLET_VOLUME.max).toBeLessThanOrEqual(lori.cargo.maxVolume);
  expect(n * PALLET_WEIGHT.max).toBeLessThanOrEqual(lori.cargo.maxWeight);
  expect(palletBatchFor({ ...lori, kind: "van" })).toBe(0);
});
