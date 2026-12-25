import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { type PremiseKind, premiseOf } from "@/world/premises";
import { Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { type LaluanPintu, PINTU_RINGAN, buatPintu, pintuDekat, sasaranPintu } from "./pintu-masuk";
import { PINTU } from "./realistik/serah";

const spot = { x: 0, z: 0 };
const SERAH = { x: 0, z: 0.4 };

/** Berjalan pada 1.25 m/s seperti penerima, sehingga sampai. */
function jalan(l: LaluanPintu, masuk: boolean) {
  const p = masuk ? { ...SERAH } : { x: l.dalam[0], z: l.dalam[1] };
  const akhir = masuk ? { x: l.dalam[0], z: l.dalam[1] } : SERAH;
  const jejak = [{ ...p }];
  for (let i = 0; i < 900 && Math.hypot(p.x - akhir.x, p.z - akhir.z) > 0.03; i++) {
    const t = sasaranPintu(p, spot, l, masuk, akhir);
    const baki = Math.hypot(t.x - p.x, t.z - p.z);
    const langkah = Math.min(baki, 1.25 / 60);
    p.x += ((t.x - p.x) / baki) * langkah;
    p.z += ((t.z - p.z) / baki) * langkah;
    jejak.push({ ...p });
  }
  expect(Math.hypot(p.x - akhir.x, p.z - akhir.z)).toBeLessThan(0.05);
  return jejak;
}

const RUPA = { ringan: PINTU_RINGAN, realistik: PINTU };
const semua = Object.entries(RUPA).flatMap(([rupa, pintu]) =>
  (Object.keys(pintu) as PremiseKind[]).flatMap((jenis) =>
    [true, false].map((masuk) => [rupa, jenis, masuk, pintu[jenis]] as const),
  ),
);

describe("penerima masuk melalui pintu, bukan dinding", () => {
  it("setiap alamat mempunyai laluan dalam kedua-dua rupa", () => {
    for (const z of DELIVERY_ZONES.filter((q) => q.type === "delivery"))
      for (const pintu of Object.values(RUPA)) expect(pintu[premiseOf(z.id)], z.name).toBeDefined();
  });

  it.each(semua)("%s, %s, masuk=%s: satah dinding dilalui di dalam bukaan yang sedang terbuka", (_r, _j, masuk, l) => {
    const jejak = jalan(l, masuk);
    const { daun } = l;
    if (!daun) return;
    const lintas = jejak.find((p, i) => i > 0 && p.z < daun.z !== jejak[i - 1].z < daun.z);
    if (!lintas) throw new Error("Pintu tidak dilalui");
    expect(Math.abs(lintas.x - daun.x)).toBeLessThan(daun.lebar / 2 - 0.2);
    expect(pintuDekat(lintas, spot, daun, masuk)).toBe(true);
    // Pintu mula dibuka sekurang-kurangnya setengah saat lebih awal.
    const awal = jejak[Math.max(0, jejak.indexOf(lintas) - 30)];
    expect(pintuDekat(awal, spot, daun, masuk)).toBe(true);
    if (masuk) expect(pintuDekat(jejak[jejak.length - 1], spot, daun, true)).toBe(false);
  });

  it.each(semua.filter(([, , masuk]) => !masuk))(
    "%s, %s: penerima yang sudah di tempatnya tidak berpatah balik ke pintu, walaupun bingkai jarang",
    (_r, _j, _m, l) => {
      // Tempat menunggu berada di luar pintu, jadi dari situ laluannya sentiasa terus.
      expect(sasaranPintu(spot, spot, l, false, spot)).toEqual(spot);
      expect(sasaranPintu(spot, spot, l, false, SERAH)).toEqual(SERAH);
      for (const dt of [1 / 60, 0.1]) {
        const p = { x: l.dalam[0], z: l.dalam[1] };
        for (let t = 0; t < 12; t += dt) {
          const s = sasaranPintu(p, spot, l, false, spot);
          const baki = Math.hypot(s.x - p.x, s.z - p.z);
          if (baki < 0.001) continue;
          const langkah = Math.min(baki, 1.25 * dt);
          p.x += ((s.x - p.x) / baki) * langkah;
          p.z += ((s.z - p.z) / baki) * langkah;
        }
        expect(Math.hypot(p.x, p.z), `dt ${dt}`).toBeLessThan(0.03);
      }
    },
  );

  it("tiang di hadapan rumah dan lobi flat dielak", () => {
    for (const [l, x, z] of [
      [PINTU.rumah, 0.2, -0.66],
      [PINTU.flat, 0, -0.68],
    ] as const)
      for (const masuk of [true, false])
        for (const p of jalan(l, masuk)) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.38);
  });

  it("dinding tertutup di bengkel dan pusat industri dilalui pada petak kiri", () => {
    // Dinding 0.6 m di belakang titik serahan; petak terbuka bengkel bermula 0.35 m dan pusat industri 3 m ke kiri.
    for (const [l, tepi] of [
      [PINTU.bengkel, -0.35],
      [PINTU.industri, -3.01],
    ] as const)
      for (const p of jalan(l, true).filter((q) => q.z < -0.55)) expect(p.x).toBeLessThan(tepi - 0.3);
  });

  it("pintu tertutup tidak dilukis, kerana pintu bangunan sudah ada di situ", () => {
    const { daun } = PINTU_RINGAN.rumah;
    if (!daun) throw new Error("Tiada daun pintu");
    const p = buatPintu(daun);
    p.buka(0);
    expect(p.akar.visible).toBe(false);
    p.buka(1);
    expect(p.akar.visible).toBe(true);
    // Dari dalam, ruang gelap tidak menutup pandangan kamera.
    const sinar = (z: number) =>
      new Raycaster(new Vector3(daun.x, daun.y + 1, daun.z + z), new Vector3(0, 0, -Math.sign(z)));
    p.akar.updateMatrixWorld(true);
    expect(sinar(3).intersectObject(p.akar.children[0])).toHaveLength(1);
    expect(sinar(-3).intersectObject(p.akar.children[0])).toHaveLength(0);
    p.buang();
  });
});
