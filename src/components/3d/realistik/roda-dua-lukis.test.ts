import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { JenisTopi } from "../jenis-topi";
import { buatBasikal } from "./basikal-moden";
import type { BadanDua } from "./bentuk";
import { buatKapcai } from "./kapcai";
import { buatKapcai150 } from "./kapcai-150";
import { DATA, DILUKIS } from "./kenderaan";
import { buatMotoElektrik } from "./moto-elektrik";
import { satukanBahan } from "./satu-bahan";
import { buatSport250 } from "./sport-250";
import { buatTopi } from "./topi";

const BINA: Record<string, () => BadanDua> = {
  basikal: () => buatBasikal(),
  "kapcai-110": () => buatKapcai(),
  "kapcai-150": () => buatKapcai150(),
  "sport-250": () => buatSport250(),
  "e-moto-prestasi": () => buatMotoElektrik(),
};

const terkecil = (n: number[]) => n.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY);
const terbesar = (n: number[]) => n.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY);

const titik = (akar: THREE.Object3D) => {
  const semua: THREE.Vector3[] = [];
  akar.updateMatrixWorld(true);
  akar.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      semua.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  });
  return semua;
};

/** Bilangan titik yang arah cahayanya sifar atau tidak sah: satu sahaja sudah menghitamkan sebahagian skrin. */
const arahRosak = (akar: THREE.Object3D) => {
  let rosak = 0;
  akar.traverse((o) => {
    const n = (o as THREE.Mesh).geometry?.attributes.normal;
    for (let i = 0; i < (n?.count ?? 0); i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) rosak++;
  });
  return rosak;
};

describe("kenderaan roda dua yang dilukis dengan kod", () => {
  it("setiap badan yang ditanda dilukis mempunyai pembinanya", () => {
    expect(Object.keys(BINA).sort()).toEqual([...DILUKIS].sort());
  });

  it.each(Object.keys(BINA))("%s: bentuk sah, di atas jalan dan sepadan dengan ukuran tunggangan", (nama) => {
    const kod = BINA[nama]();
    const d = DATA[nama as keyof typeof DATA];
    const hendal = titik(kod.hendal);
    expect(arahRosak(kod.tetap) + arahRosak(kod.hendal), "arah cahaya rosak").toBe(0);
    const semua = [...titik(kod.tetap), ...hendal];
    expect(semua.length).toBeGreaterThan(1000);
    expect(semua.every((v) => Number.isFinite(v.x + v.y + v.z))).toBe(true);
    expect(terkecil(semua.map((v) => v.y))).toBeGreaterThan(0);
    const { genggam, pelana } = d;
    if (!genggam || !pelana) throw new Error("ukuran tiada");
    for (const s of [1, -1]) {
      const g = new THREE.Vector3(s * genggam.x, genggam.y, genggam.z);
      expect(terkecil(hendal.map((v) => v.distanceTo(g))), `genggaman ${s}`).toBeLessThan(0.045);
    }
    const tinggi = titik(kod.tetap).filter((v) => Math.abs(v.x) < 0.05 && Math.abs(v.z - pelana.z) < 0.04);
    expect(Math.abs(terbesar(tinggi.map((v) => v.y)) - pelana.y), "tinggi pelana").toBeLessThan(0.05);
  });
});

it.each([
  ["basikal", 3, 4],
  ["kapcai-110", 5, 4],
  ["kapcai-150", 5, 4],
  ["sport-250", 7, 2],
  ["e-moto-prestasi", 3, 3],
])("%s: bahagian yang berbeza warna sahaja dilukis sekali gus", (nama, tetap, hendal) => {
  const kod = BINA[nama]();
  satukanBahan(kod.tetap);
  satukanBahan(kod.hendal);
  expect(kod.tetap.children.length, "rangka").toBeLessThanOrEqual(tetap);
  expect(kod.hendal.children.length, "hendal").toBeLessThanOrEqual(hendal);
  const satu = kod.tetap.children.find((o) => (o as THREE.Mesh).geometry.attributes.sifat) as THREE.Mesh;
  const { color, sifat, position } = satu.geometry.attributes;
  expect([color.count, sifat.count]).toEqual([position.count, position.count]);
  expect(new Set(Array.from({ length: color.count }, (_, i) => color.getX(i).toFixed(4))).size).toBeGreaterThan(1);
});

describe("topi keledar", () => {
  it.each(["basikal", "terbuka"] satisfies JenisTopi[])(
    "%s menutup ubun-ubun dan membiarkan muka kelihatan",
    (jenis) => {
      const v = titik(buatTopi(jenis));
      expect(arahRosak(buatTopi(jenis)), "arah cahaya rosak").toBe(0);
      expect(v.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true);
      expect(terbesar(v.map((p) => p.y))).toBeGreaterThan(0.22);
      expect(buatTopi(jenis).name).toBe("topi");
    },
  );
});
