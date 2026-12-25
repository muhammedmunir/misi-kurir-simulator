import { useGameStateStore } from "@/store/gamestate";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { gayaPekerja, rancangMuat, tamatMuat } from "@/warehouse/pekerja";
import { TIANG_JEJARI, TIANG_PINTU, WAREHOUSE } from "@/warehouse/warehouse-logic";
import { beforeEach, describe, expect, it } from "vitest";
import { PLAYER_RADIUS, resolveCircle } from "../world-collision";
import { COLLIDERS, dalamGudang } from "./colliders";
import { lupaLanggar } from "./langgar";
import { PETAK_BESAR, petakGudang } from "./petak-gudang";
import { playerMutable } from "./state";
import { stepVehicle } from "./vehicle";

const PINTU_Z = WAREHOUSE.center.z - WAREHOUSE.depth / 2;
const { motor } = playerMutable;

describe("ambang gudang", () => {
  beforeEach(() => {
    lupaLanggar();
    playerMutable.jatuh = playerMutable.goyang = null;
  });

  it.each(VEHICLE_CATALOG.map((m) => m.id))("%s tidak boleh masuk melalui mana-mana bahagian pintu", (id) => {
    useGameStateStore.setState({ activeVehicleId: id });
    for (const laju of [2, 6, 25])
      for (let x = -2.9; x <= 2.9; x += 0.29) {
        Object.assign(motor, { x: WAREHOUSE.center.x + x, z: PINTU_Z - 5, heading: 0, speed: laju });
        for (let i = 0; i < 150 && !playerMutable.jatuh; i++) {
          stepVehicle({ forward: 1, right: 0, sprint: false, brake: false } as never, id === "basikal", 0.05);
          expect(dalamGudang(motor)).toBe(false);
        }
        playerMutable.jatuh = null;
        lupaLanggar();
      }
  });

  it("kurier berjalan lurus melalui setiap celah, dan tidak menembusi tiang", () => {
    const jalan = (x: number) => {
      let p = { x: WAREHOUSE.center.x + x, z: PINTU_Z - 2 };
      for (let i = 0; i < 80; i++) p = resolveCircle({ x: p.x, z: p.z + 0.05 }, PLAYER_RADIUS, COLLIDERS);
      return p;
    };
    for (const x of [-1.5, 0, 1.5]) expect(jalan(x)).toMatchObject({ x: WAREHOUSE.center.x + x });
    // Sipi sedikit daripada tengah tiang: tergelincir ke celah terdekat dan tetap masuk.
    for (const t of TIANG_PINTU) for (const s of [-0.12, 0.12]) expect(dalamGudang(jalan(t + s))).toBe(true);
  });

  it("palet pada troli pekerja muat di antara tiang", () => {
    const r = rancangMuat(3, "lori", PETAK_BESAR, { kotak: 0, pukal: 0, palet: 4 });
    if (!r) throw new Error("tiada rancangan");
    for (const i of [0, 1])
      for (let t = 0; t < tamatMuat(r); t += 0.02) {
        const g = gayaPekerja(r, i, t);
        if (Math.abs(g.z - PINTU_Z) > 0.3) continue;
        for (const x of TIANG_PINTU)
          expect(Math.abs(g.x - WAREHOUSE.center.x - x)).toBeGreaterThan(0.6 + TIANG_JEJARI - 0.03);
      }
  });

  it("petak letak berada di luar gudang", () => {
    for (const { id } of VEHICLE_CATALOG) expect(dalamGudang(petakGudang(id))).toBe(false);
  });
});
