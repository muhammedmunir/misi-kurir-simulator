import { VEHICLE_CATALOG, isCarLike } from "@/vehicles/catalog";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { kacaCermin } from "./CerminKenderaan";
import { buatCermin, kelengkapanRingan, perumahMeter } from "./kelengkapan-ringan";
import { aturPandanganBelakang, kotakDalamCermin, pandanganBelakang } from "./pandangan-belakang";
import type { Point } from "./vehicle-parts";

/** Mata penunggang yang diukur pada telefon 2.167:1, dalam koordinat kenderaan. */
const MATA: Record<string, Point> = {
  "hatchback-13": [-0.399, 1.194, 0.298],
  "van-kargo": [-0.399, 1.526, 1.163],
  "lori-kargo": [-0.399, 1.866, 2.349],
};
function kameraBagi(id: string, kereta: boolean) {
  const mata = MATA[id] ?? (kereta ? null : ([0.03, 1.28, 0.045] as Point));
  if (!mata) return null;
  const kamera = new PerspectiveCamera(64.5, 2.167, 0.05, 100);
  const tunduk = kereta ? 0.14 : 0.33;
  kamera.position.set(...mata);
  kamera.lookAt(mata[0], mata[1] - Math.sin(tunduk), mata[2] + Math.cos(tunduk));
  kamera.updateMatrixWorld();
  return kamera;
}

describe.each(VEHICLE_CATALOG.map((v) => [v.id, isCarLike(v.kind)] as const))("kelengkapan %s", (id, kereta) => {
  const alat = kelengkapanRingan(id, kereta);
  it("meter dan cermin berada di dalam gambar penunggang", () => {
    const kamera = kameraBagi(id, kereta);
    if (!kamera) return;
    const { meter, cermin } = alat;
    const m = new Vector3(...meter.titik).project(kamera);
    expect(Math.abs(m.x)).toBeLessThan(0.5);
    expect(Math.abs(m.y)).toBeLessThan(0.95);
    const [x, y, z] = cermin.titik;
    for (const sisi of kereta ? [-1] : [-1, 1]) {
      const c = new Vector3(sisi * x, y, z).project(kamera);
      expect(Math.abs(c.x)).toBeLessThan(1);
      expect(Math.abs(c.y)).toBeLessThan(0.9);
    }
  });
  it("kaca menghadap ke belakang dan tidak tenggelam dalam cangkerangnya", () => {
    const kaca = kacaCermin(alat.cermin);
    const { normal, uv } = kaca.attributes;
    for (let i = 0; i < normal.count; i++) {
      expect(normal.getZ(i)).toBeLessThan(-0.8);
      expect(uv.getX(i)).toBeGreaterThanOrEqual(-1e-6);
      expect(uv.getX(i)).toBeLessThanOrEqual(1 + 1e-6);
    }
    kaca.dispose();
  });
  it("perumah tiada NaN dan mengelilingi titiknya", () => {
    const bahagian = [perumahMeter(alat.meter), ...buatCermin(alat.cermin, 1)];
    for (const g of bahagian) {
      expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(g.attributes.normal.array).every(Number.isFinite)).toBe(true);
    }
    bahagian[0].computeBoundingBox();
    expect(bahagian[0].boundingBox?.distanceToPoint(new Vector3(...alat.meter.titik))).toBeLessThan(0.01);
    for (const g of bahagian) g.dispose();
  });
});

it("benda di belakang kekal dilukis hanya semasa cermin aktif", () => {
  const kotak = new Box3(new Vector3(-1, 0, -21), new Vector3(1, 2, -19));
  pandanganBelakang.aktif = false;
  expect(kotakDalamCermin(kotak)).toBe(false);
  const kamera = new PerspectiveCamera(34, 2.6, 0.2, 90);
  kamera.position.set(0, 1.25, -1.35);
  kamera.lookAt(0, 0.75, -11.35);
  aturPandanganBelakang(kamera);
  expect(kotakDalamCermin(kotak)).toBe(true);
  expect(kotakDalamCermin(kotak.clone().translate(new Vector3(0, 0, 60)))).toBe(false);
  pandanganBelakang.aktif = false;
});
