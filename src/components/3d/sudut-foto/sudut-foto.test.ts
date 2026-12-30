import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { SUDUT_FOTO, catatSudut, pejalSudut, sudutDi, sudutDirakam } from "@/world/sudut-foto";
import { beforeEach, describe, expect, it } from "vitest";
import { blockPlacements } from "../city-blocks";
import { COLLIDERS } from "../player/colliders";
import { binaMural, binaSudut } from "./index";
import { MUKA_JAM, PUSAT_JAM, jarumJam } from "./jam";

const PEJAL = pejalSudut();
const sama = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

describe.each(SUDUT_FOTO.map((s, i) => [s.nama, s, PEJAL[i]] as const))("%s", (_nama, s, kotak) => {
  it("berdiri di tanah kosong, jauh dari jalan, pokok dan pintu serahan", () => {
    const lain = COLLIDERS.filter((c) => !sama(c, kotak));
    expect(lain).toHaveLength(COLLIDERS.length - 1);
    const kena = lain.filter(
      (c) =>
        c.maxX > kotak.minX - 0.6 &&
        c.minX < kotak.maxX + 0.6 &&
        c.maxZ > kotak.minZ - 0.6 &&
        c.minZ < kotak.maxZ + 0.6,
    );
    expect(kena).toEqual([]);
    const diri = lain.filter(
      ({ minX, maxX, minZ, maxZ }) =>
        Math.hypot(
          Math.max(minX - s.berdiri.x, s.berdiri.x - maxX, 0),
          Math.max(minZ - s.berdiri.z, s.berdiri.z - maxZ, 0),
        ) < 0.8,
    );
    expect(diri).toEqual([]);
    for (const p of blockPlacements())
      if (p.model.includes("tree"))
        expect(Math.hypot(p.x - s.x, p.z - s.z), p.model).toBeGreaterThan(s.pejal.w / 2 + 1);
    for (const { position: p } of DELIVERY_ZONES) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(8);
    // Hadapan blok berakhir 6 m dari tengah jalan.
    const jalan = Math.ceil(s.berdiri.z / 40) * 40;
    expect(jalan - s.berdiri.z).toBeGreaterThan(6.4);
    expect(sudutDi(s.berdiri)?.id).toBe(s.id);
  });

  it("ringan dan normalnya sah", () => {
    const semua = [binaSudut(s.id, true), ...(s.id === "mural" ? [binaMural()] : [])];
    let segi = 0;
    for (const { attributes: a } of semua) {
      segi += a.position.count / 3;
      for (let i = 0; i < a.normal.count; i++)
        expect(Math.hypot(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i))).toBeGreaterThan(0.5);
    }
    expect(segi).toBeLessThan(6_000);
  });
});

it("jarum menunjukkan 3:00 pada muka hadapan", () => {
  const { geometri, putar } = jarumJam();
  putar(15 * 60);
  const { position: p, normal: n } = geometri.attributes;
  // Muka pertama menghadap +z: jarum jam ke kanan, jarum minit ke atas.
  let [kanan, atas] = [0, 0];
  for (let i = 0; i < 6; i++) kanan = Math.max(kanan, p.getX(i));
  for (let i = 6; i < 12; i++) atas = Math.max(atas, p.getY(i) - PUSAT_JAM);
  expect(kanan).toBeCloseTo(0.4, 2);
  expect(atas).toBeCloseTo(0.57, 2);
  expect(p.getZ(0)).toBeCloseTo(MUKA_JAM, 1);
  expect(n.getZ(0)).toBe(1);
});

describe("rekod", () => {
  beforeEach(() => localStorage.clear());
  it("mengira setiap sudut sekali dan mengabaikan simpanan yang rosak", () => {
    catatSudut("mural");
    catatSudut("mural");
    catatSudut("jam");
    expect(sudutDirakam()).toEqual(["jam", "mural"]);
    localStorage.setItem("mks-sudut-foto", "{");
    expect(sudutDirakam()).toEqual([]);
  });
});
