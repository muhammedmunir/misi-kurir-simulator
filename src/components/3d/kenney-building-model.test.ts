import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { describe, expect, it } from "vitest";
import { blockPlacements } from "./city-blocks";
import { buildingLayout, cityZone } from "./city-layout";
import { commercialBuildingModel, destinationHouses, emptyLotTrees } from "./kenney-building-model";
import { ROAD_LINES } from "./road-tiles";

describe("model bangunan Kenney", () => {
  it("memilih bangunan biasa pada 15 m dan pencakar langit apabila lebih tinggi", () => {
    expect(commercialBuildingModel(15, 13)).toBe("building-n");
    expect(commercialBuildingModel(15, 14)).toBe("building-a");
    expect(commercialBuildingModel(15.01, 4)).toBe("building-skyscraper-e");
    expect(commercialBuildingModel(15.01, 5)).toBe("building-skyscraper-a");
  });

  it("mengira model mengikut turutan alamat dan mengecualikan gudang", () => {
    const houses = destinationHouses();
    const addresses = DELIVERY_ZONES.filter((zone) => zone.type === "delivery");
    expect(houses.map(({ sign }) => sign)).toEqual(
      addresses.map((zone) => (zone.id === "zone-delivery-4" ? null : zone.name)),
    );
    expect(houses[3]).toMatchObject({ kind: "rumah", kit: "city-kit-suburban", model: "building-type-d" });
    // Pelan 025: w/h/d = saiz model × faktor skala seragam (diuji kontrak 025), bukan lagi 8 × 6.4 × 6 tetap.
    expect(houses[0]).toMatchObject({ x: 60 });
    expect(houses[0].z).toBeGreaterThan(20 - 14);
    expect(houses[0].z + houses[0].d / 2).toBeLessThan(
      DELIVERY_ZONES.find((z) => z.lot?.x === 60 && z.type === "delivery")?.position.z ?? 0,
    );
  });
});

describe("zon bandar", () => {
  it("menempatkan menara pusat dan papan tanda di lot bebas sepanjang jalan utama", () => {
    const block = (v: number) => Math.floor(v / 40) * 40 + 20;
    const zoneOf = (p: { x: number; z: number }) => cityZone(block(p.x), block(p.z));
    expect(cityZone(20, 20)).toBe("pusat");
    expect(cityZone(20, 100)).toBe("jalan-utama");
    expect(cityZone(100, 100)).toBe("pinggir");
    const towers = buildingLayout().filter((p) => zoneOf(p) === "pusat");
    expect(towers.length).toBeGreaterThan(0);
    expect(towers.every((p) => p.height > 15)).toBe(true);
    const signs = blockPlacements().filter((p) => p.sign);
    expect(new Set(signs.map((p) => p.sign))).toEqual(new Set(["Kedai Runcit", "Gerai Minuman"]));
    for (const p of signs) {
      expect(zoneOf(p)).toBe("jalan-utama");
      expect(DELIVERY_ZONES.some(({ lot }) => lot?.x === block(p.x) && lot.z === block(p.z))).toBe(false);
    }
  });
});

describe("pokok lot kosong", () => {
  it("meletakkan 3–5 pokok dalam setiap lot kosong secara deterministik", () => {
    const trees = emptyLotTrees();
    expect(trees).toEqual(emptyLotTrees());
    expect(new Set(trees.map(({ model }) => model))).toEqual(new Set(["tree-large", "tree-small"]));

    const occupied = [...buildingLayout(), ...DELIVERY_ZONES.flatMap(({ lot }) => (lot ? [lot] : []))];
    for (const minX of ROAD_LINES) {
      for (const minZ of ROAD_LINES) {
        const inLot = ({ x, z }: { x: number; z: number }) => x > minX && x < minX + 40 && z > minZ && z < minZ + 40;
        const lotTrees = trees.filter(inLot);
        if (occupied.some(inLot)) {
          expect(lotTrees).toHaveLength(0);
        } else {
          expect(lotTrees.length).toBeGreaterThanOrEqual(3);
          expect(lotTrees.length).toBeLessThanOrEqual(5);
        }
      }
    }
  });

  it("memastikan seluruh kanopi tidak bertindih dengan jalan atau bangunan", () => {
    const buildings = buildingLayout();
    const houses = destinationHouses();
    for (const tree of emptyLotTrees()) {
      for (const line of ROAD_LINES) {
        expect(Math.abs(tree.x - line) - tree.w / 2).toBeGreaterThan(6);
        expect(Math.abs(tree.z - line) - tree.d / 2).toBeGreaterThan(6);
      }
      for (const { x, z, w, d } of [...buildings.map((b) => ({ ...b, w: b.width, d: b.depth })), ...houses]) {
        expect(Math.abs(tree.x - x) > (tree.w + w) / 2 || Math.abs(tree.z - z) > (tree.d + d) / 2).toBe(true);
      }
    }
  });
});
