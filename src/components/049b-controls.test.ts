import { vehicleFollow } from "@/components/3d/camera-framing";
import { sackSize } from "@/components/3d/parcel-pose";
import { receiverOutfit } from "@/delivery/receiver-look";
import { premiseOf } from "@/world/premises";
import { describe, expect, it } from "vitest";
import { staminaHint } from "./stamina-hint";

describe("pembawaan dan kamera kurier", () => {
  it("menjadikan pampasan susulan berasingan daripada jarak bingkai", () => {
    expect(vehicleFollow(10, 0, 25, 6)).toEqual({ distance: 10, lead: 0 });
    expect(vehicleFollow(10, 15, 25, 15)).toEqual({ distance: 11.2, lead: 1 });
    expect(vehicleFollow(10, 28, 25, 22.8)).toEqual({ distance: 12, lead: 28 / 22.8 });
  });

  it("membesarkan ketiga-tiga paksi guni tanpa melebarkan bentuk tanpa had", () => {
    const four = sackSize(4);
    const eight = sackSize(8);
    expect(eight.width * eight.height * eight.depth).toBeCloseTo(2 * four.width * four.height * four.depth);
    expect(eight.width).toBeGreaterThan(four.width);
    expect(sackSize(100)).toEqual(sackSize(9));
  });

  it("mengutamakan keletihan berbanding petunjuk bawa barang pada kedua-dua kawalan", () => {
    for (const touch of [false, true]) {
      expect(staminaHint({ touch, carrying: true, exhausted: true })).toBe("");
      expect(staminaHint({ touch, carrying: true, exhausted: false })).toBe("Membawa barang: tidak boleh lari");
    }
  });
});

it("menggunakan pakaian biasa untuk alamat tidak dikenali dan pakaian kerja untuk industri", () => {
  expect(receiverOutfit(premiseOf("toString"))).toBe("biasa");
  expect(receiverOutfit(premiseOf("zone-delivery-3"))).toBe("baju-kerja");
});
