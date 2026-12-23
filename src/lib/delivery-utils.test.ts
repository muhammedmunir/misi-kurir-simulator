import { describe, expect, it } from "vitest";
import { DELIVERY_ZONES } from "./delivery-system";
import { findNearbyInteractable } from "./delivery-utils";

describe("petak parkir alamat industri", () => {
  const bengkel = DELIVERY_ZONES.find((z) => z.id === "zone-delivery-7");
  const petak = { x: bengkel?.parking?.x ?? 0, z: bengkel?.parking?.z ?? 0 };

  it("dikira sebagai alamat bagi lori di dok", () => {
    expect(findNearbyInteractable(petak, DELIVERY_ZONES)?.id).toBe("zone-delivery-7");
  });

  it("tidak membenarkan kurier berjalan kaki menyerah parsel dari petak itu", () => {
    expect(findNearbyInteractable(petak, DELIVERY_ZONES, false)).toBeNull();
  });
});
