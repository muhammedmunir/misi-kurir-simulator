import { petiHari } from "@/bersama/cabaran";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { GERAI } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, pumpFor } from "@/vehicles/fuel-stations";
import { beforeEach, describe, expect, it } from "vitest";
import { bulatanBadan } from "../pedestrian-crowd";
import { buatPetaTanah } from "../realistik/peta-tanah";
import { batangPokok, susunTumbuhan } from "../realistik/susun-tumbuhan";
import { perabotStesen } from "../station-colliders";
import { MOTOR_RADIUS, PLAYER_RADIUS, resolveCircle } from "../world-collision";
import { dekatKenderaan } from "./dekat-kenderaan";
import { elakBadan } from "./halang-kenderaan";
import { PETAK_BESAR, PETAK_KECIL } from "./petak-gudang";
import { playerMutable } from "./state";

const { motor, pos } = playerMutable;
const jalan = (dari: { x: number; z: number }, dx: number, dz: number, bingkai = 200) => {
  let p = dari;
  for (let i = 0; i < bingkai; i++) p = elakBadan(p, { x: p.x + dx * 0.02, z: p.z + dz * 0.02 }, 0.016);
  return p;
};

describe("pejalan kaki dan kenderaan", () => {
  // Tempat lapang di tengah blok, jauh daripada trafik.
  beforeEach(() => Object.assign(motor, { x: 100, z: 100, heading: 0.6, speed: 0 }));

  it.each([
    ["hatchback-13", "kereta"],
    ["van-kargo", "van"],
    ["lori-kargo", "lori"],
  ] as const)("%s yang diparkir tidak boleh ditembusi, tetapi boleh dinaiki dari mana-mana sisi", (id, kind) => {
    useGameStateStore.setState({ activeVehicleId: id });
    const { width, length } = carBody(kind);
    for (let sudut = 0; sudut < 6.28; sudut += 0.4) {
      const arah = { x: Math.sin(sudut), z: Math.cos(sudut) };
      const p = jalan({ x: 100 + arah.x * 6, z: 100 + arah.z * 6 }, -arah.x, -arah.z);
      const dx = p.x - 100;
      const dz = p.z - 100;
      const sisi = Math.abs(dx * Math.cos(0.6) - dz * Math.sin(0.6)) - width / 2;
      const hujung = Math.abs(dx * Math.sin(0.6) + dz * Math.cos(0.6)) - length / 2;
      expect(Math.max(sisi, hujung)).toBeGreaterThan(0.2);
      pos.set(p.x, 0, p.z);
      expect(dekatKenderaan()).toBe(true);
    }
  });

  it("pemain yang terperangkap di dalam badan ditolak keluar tanpa melompat", () => {
    useGameStateStore.setState({ activeVehicleId: "lori-kargo" });
    let p = { x: 100, z: 100 };
    for (let i = 0; i < 200; i++) {
      const baharu = elakBadan(p, p, 0.016);
      expect(Math.hypot(baharu.x - p.x, baharu.z - p.z)).toBeLessThan(0.05);
      p = baharu;
    }
    expect(Math.hypot(p.x - 100, p.z - 100)).toBeGreaterThan(carBody("lori").width / 2);
  });

  it("basikal boleh didekati seperti biasa", () => {
    useGameStateStore.setState({ activeVehicleId: "basikal" });
    expect(elakBadan({ x: 100, z: 100.4 }, { x: 100, z: 100.2 }, 0.016)).toEqual({ x: 100, z: 100.2 });
  });

  it("orang awam mengelilingi seluruh panjang lori", () => {
    useGameStateStore.setState({ activeVehicleId: "lori-kargo" });
    const b = bulatanBadan(motor);
    const jauh = Math.max(...b.map((c) => Math.hypot(c.x - 100, c.z - 100) + c.r));
    expect(jauh).toBeCloseTo(carBody("lori").length / 2);
    for (let i = 1; i < b.length; i++)
      expect(Math.hypot(b[i].x - b[i - 1].x, b[i].z - b[i - 1].z)).toBeLessThan(b[i].r * 2);
  });
});

describe("perabot yang boleh dilanggar", () => {
  it("pam dan pengecas padat, dan tempat mengisi masih boleh dicapai", () => {
    const kotak = perabotStesen();
    const { x, z } = FUEL_STATIONS[0].position;
    expect(resolveCircle({ x: x - 2.05, z: z + 0.3 }, MOTOR_RADIUS, kotak).hit).toBe(true);
    for (const dx of [-1, 0, 1]) {
      const p = resolveCircle({ x: x + dx, z }, PLAYER_RADIUS, kotak);
      expect(p.hit).toBe(false);
      expect(pumpFor(p, { full: false, human: false })).toBeDefined();
    }
    for (const s of CHARGE_STATIONS) expect(resolveCircle(s.position, 0.9, kotak).hit, s.name).toBe(false);
  });

  it("batang pokok tidak menghalang pintu, petak letak, gerai atau peti lumba", () => {
    const batang = batangPokok(susunTumbuhan(buatPetaTanah()));
    expect(batang.length).toBeGreaterThan(100);
    const lapang = [
      ...DELIVERY_ZONES.flatMap((d) => [d.position, d.parking ?? d.position]),
      ...GERAI.flatMap((g) => [g.position, g.parking]),
      ...petiHari(1).map((p) => p.titik),
      PETAK_BESAR,
      PETAK_KECIL,
      ...CHARGE_STATIONS.map((s) => s.position),
      ...FUEL_STATIONS.map((s) => s.position),
    ];
    for (const p of lapang) expect(resolveCircle(p, 1.2, batang).hit, `${p.x},${p.z}`).toBe(false);
  });
});
