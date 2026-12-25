import { DELIVERY_REWARD_MAX, DELIVERY_REWARD_MIN } from "@/data/economy";
import { BULK_REWARD_MAX, BULK_REWARD_MIN, bulkBatchFor } from "@/delivery/bulk";
import { inboundBatchFor } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";
import { type VehicleModel, modelOf } from "./catalog";

const bayaranTrip = (m: VehicleModel) =>
  bulkBatchFor(m)
    ? (bulkBatchFor(m) * (BULK_REWARD_MIN + BULK_REWARD_MAX)) / 2
    : (inboundBatchFor(m) * (DELIVERY_REWARD_MIN + DELIVERY_REWARD_MAX)) / 2;

/** Pelan 060: satu trip mengambil dua hingga empat minit, jadi 150 trip ialah had sabar pemain bagi satu ganjaran. */
describe("imbangan harga kenderaan", () => {
  it.each([
    ["basikal", "kapcai-110"],
    ["kapcai-110", "hatchback-13"],
    ["hatchback-13", "sedan-16"],
    ["sedan-16", "van-kargo"],
    ["van-kargo", "lori-kargo"],
  ])("%s ke %s tidak melebihi 150 trip biasa", (dari, ke) => {
    const a = modelOf(dari);
    const b = modelOf(ke);
    if (!a || !b) throw new Error("model tiada");
    expect(b.price / bayaranTrip(a)).toBeLessThanOrEqual(150);
  });
});
