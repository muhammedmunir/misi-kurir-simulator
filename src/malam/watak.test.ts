import { tempatPameran } from "@/components/3d/Pameran";
import { COLLIDERS } from "@/components/3d/player/colliders";
import { PETAK_BESAR, PETAK_KECIL } from "@/components/3d/player/petak-gudang";
import { PLAYER_RADIUS, resolveCircle } from "@/components/3d/world-collision";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { useTutorial } from "@/tutorial/simpanan";
import { TEMPAT } from "@/warehouse/pekerja";
import { afterEach, expect, it } from "vitest";
import { BENGKEL, ORANG_GUDANG, tempatDi, tempatTerbuka } from "./tempat";
import { WATAK } from "./watak";

const jarak = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const awal = useTutorial.getState();
afterEach(() => useTutorial.setState(awal));

it("Abang Din dan Kak Lina boleh ditegur dalam solo sahaja, dan tidak ditanda pada peta", () => {
  useTutorial.setState({ selesai: true });
  for (const o of ORANG_GUDANG) {
    expect(tempatDi(o.position, false)).toBe(o);
    expect(tempatDi(o.position, true)).toBeUndefined();
    expect(tempatTerbuka(false)).not.toContain(o);
  }
  useTutorial.setState({ selesai: false, mula: true });
  for (const o of ORANG_GUDANG) expect(tempatDi(o.position, false)).toBeUndefined();
});

it("tiada butang bertindih: mereka jauh dari meja isihan, petak kenderaan dan pekerja", () => {
  for (const o of ORANG_GUDANG) {
    expect(jarak(o.position, DELIVERY_ZONES[0].position)).toBeGreaterThan(4 + o.jejari);
    for (const p of [PETAK_BESAR, PETAK_KECIL]) expect(jarak(o.position, p)).toBeGreaterThan(5);
    for (const t of TEMPAT) expect(jarak(o.position, t)).toBeGreaterThan(3);
  }
  expect(jarak(WATAK.raju, BENGKEL.position)).toBeLessThan(BENGKEL.jejari);
});

it("semua orang berdiri di tempat lapang yang boleh dihampiri", () => {
  for (const o of Object.values(WATAK)) expect(resolveCircle(o, PLAYER_RADIUS, COLLIDERS).hit).toBe(false);
});

it("kenderaan pameran muat di halaman tanpa menyentuh Kak Lina", () => {
  for (const jenis of ["motor", "kereta", "van", "lori"] as const) {
    const { kotak } = tempatPameran(jenis);
    expect(kotak.minX).toBeGreaterThan(WATAK.penjual.x + 1);
    expect(kotak.maxX).toBeLessThan(32.7);
    expect(kotak.minZ).toBeGreaterThan(6.5);
    expect(kotak.maxZ).toBeLessThan(11.5);
  }
});
