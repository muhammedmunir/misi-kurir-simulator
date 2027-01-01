import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { expect, it } from "vitest";
import { DATA, KERETA_LUKIS, bahagian, jadiTeksi } from "./kenderaan";
import { LANTAI_KATIL } from "./kereta-katil";
import { lukisKereta, petakKereta, ukuranKereta } from "./kereta-lukis";
import type { NamaKereta } from "./kereta-reka";
import { bukaBelakang } from "./pintu-belakang";

const PETAK = 16;
const kereta = ["sedan", "hatchback", "van", "suv", "lori"] as const;

it("senarai kereta lukisan sepadan dengan penjananya", () => {
  expect([...KERETA_LUKIS].sort()).toEqual([...kereta, "teksi"].sort());
});

it.each(kereta)("%s: bentuknya sah, setangkup dan dalam had segi tiga", (nama: NamaKereta) => {
  const roda = DATA[nama].roda.map((r) => ({ ...r }));
  const g = lukisKereta(nama, roda as Parameters<typeof lukisKereta>[1]);
  const bil = (n: string) => (g[n].index?.count ?? 0) / 3;
  expect(Object.keys(g).sort()).toEqual(
    ["badan", ...["depan", "belakang"].flatMap((d) => [`roda-${d}-kiri`, `roda-${d}-kanan`])]
      .flatMap((n) => [n, `${n}~1`])
      .sort(),
  );
  expect(bil("badan")).toBeLessThan(45_000);
  expect(bil("badan~1")).toBeLessThan(bil("badan") / 2);
  for (const [n, h] of Object.entries(g)) {
    for (const a of ["position", "normal"])
      expect((h.attributes[a].array as Float32Array).every(Number.isFinite), n).toBe(true);
    const { normal, uv } = h.attributes;
    for (let i = 0; i < normal.count; i++) {
      const panjang = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (Math.abs(panjang - 1) > 0.02) throw new Error(`${n}: normal ${i} sepanjang ${panjang}`);
      const warna = Math.floor(uv.getX(i) * PETAK) + Math.floor(uv.getY(i) * PETAK) * PETAK;
      if (warna < 0 || warna >= PETAK * PETAK) throw new Error(`${n}: petak ${warna}`);
    }
  }
  const k = g.badan.boundingBox as THREE.Box3;
  expect(Math.abs(k.max.x + k.min.x)).toBeLessThan(0.01);

  // Data yang dipakai oleh permainan mestilah daripada resipi yang sama.
  const ukur = ukuranKereta(nama);
  expect(DATA[nama]).toMatchObject(ukur);
  for (const [y, xk, zk, xt, zt] of ukur.tiang) {
    expect(y).toBeGreaterThan(0.9);
    expect(xt).toBeGreaterThan(xk);
    // Tiang yang lebih lebar menghalang pandangan pemandu ke kanan.
    expect(Math.hypot(xt - xk, zt - zk)).toBeLessThan(0.21);
  }
});

it.each(["sedan", "hatchback", "van"] as const)(
  "%s: penutup belakang terbuka dan tertutup semula tanpa kehilangan segi tiga",
  (nama: NamaKereta) => {
    const asal = lukisKereta(nama, DATA[nama].roda as Parameters<typeof lukisKereta>[1]).badan;
    const bahan = new THREE.MeshBasicMaterial();
    const [badan, kaca, plat] = [0, 1, 2].map(() => new THREE.Mesh(asal, bahan));
    const akar = new THREE.Group();
    const tutup = bukaBelakang(nama, akar, { asal, badan, kaca, plat });
    const bil = (g: THREE.BufferGeometry) => g.index?.count ?? 0;
    const daun: THREE.Mesh[] = [];
    const penutup = akar.getObjectByName("pintu-belakang") as THREE.Group;
    for (const e of penutup.children.slice(1))
      e.traverse((o) => (o as THREE.Mesh).isMesh && daun.push(o as THREE.Mesh));
    const bahagian = daun.filter((m) => m.geometry !== asal).reduce((a, m) => a + bil(m.geometry), 0);
    expect(bahagian).toBeGreaterThan(600);
    expect(bil(badan.geometry) + bil(kaca.geometry) + bahagian).toBe(bil(asal));
    expect(plat.visible).toBe(false);

    // Terbuka ke belakang atau ke atas, bukan ke dalam kereta.
    const kotak = new THREE.Box3().setFromObject(penutup.children[penutup.children.length - 1]);
    const k = DATA[nama].kotak;
    expect(nama === "van" ? k[2] - kotak.min.z : kotak.max.y - k[4] * 0.7).toBeGreaterThan(0.3);

    tutup?.();
    expect(badan.geometry).toBe(asal);
    expect(plat.visible).toBe(true);
    expect(akar.children).toHaveLength(0);
  },
);

it("lori: lantai katil dan penutup tangki berada di tempat yang dipakai oleh permainan", () => {
  expect(DATA.lori.lantai).toBe(LANTAI_KATIL);
  const { badan } = lukisKereta("lori", DATA.lori.roda as Parameters<typeof lukisKereta>[1]);
  const jaring = new THREE.Mesh(badan, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  // Muncung pam berhenti di [0.866, 0.72, 0.65]; lihat `player/aksi-stesen.ts`.
  const sinar = new THREE.Raycaster(new THREE.Vector3(2, 0.72, 0.65), new THREE.Vector3(-1, 0, 0));
  expect(sinar.intersectObject(jaring)[0].point.x).toBeCloseTo(0.866, 2);
  // Di antara palet dan lantai: sinar dari atas mengenai papan, bukan casis.
  const atas = new THREE.Raycaster(new THREE.Vector3(0.5, 3, -1), new THREE.Vector3(0, -1, 0));
  expect(atas.intersectObject(jaring)[0].point.y).toBeCloseTo(LANTAI_KATIL, 2);
});

it("petak warna: kaca, pintu, lampu dan cat ditanda dalam topeng", () => {
  const { topeng, warna } = petakKereta([0.2, 0.3, 0.4]);
  const baca = (x: number, y: number) => [...topeng.slice((y * PETAK + x) * 4, (y * PETAK + x) * 4 + 4)];
  expect(baca(0, 0)).toEqual([0, 0, 0, 255]);
  expect(baca(0, 1)).toEqual([0, 255, 0, 255]);
  expect(baca(1, 0)).toEqual([255, 0, 0, 63]);
  expect(baca(1, 4)).toEqual(baca(1, 0));
  expect(warna[3]).toBe(255);
});

it("teksi: sedan dengan bumbung putih dan papan, dan rodanya masih boleh dicantum seperti fail GLB", () => {
  const bahan = new THREE.MeshStandardMaterial();
  const sedan = new THREE.Group();
  const asal = lukisKereta("sedan", DATA.sedan.roda as Parameters<typeof lukisKereta>[1]);
  for (const [nama, g] of Object.entries(asal)) {
    // Fail GLB memberi normal Int16 yang berselang, bukan Float32.
    const n = g.attributes.normal;
    const padat = new THREE.InterleavedBuffer(new Int16Array(n.count * 4), 4);
    const b = new THREE.InterleavedBufferAttribute(padat, 3, 0, true);
    for (let i = 0; i < n.count; i++) b.setXYZ(i, n.getX(i), n.getY(i), n.getZ(i));
    const h = g.clone().setAttribute("normal", b as unknown as THREE.BufferAttribute);
    const m = new THREE.Mesh(h, bahan);
    m.name = nama;
    sedan.add(m);
  }
  const teksi = jadiTeksi(sedan);
  expect(jadiTeksi(sedan)).toBe(teksi);
  const g = bahagian(teksi, "teksi");
  for (const akhir of ["", "~1"]) {
    expect(mergeGeometries([g[`badan${akhir}`], g[`roda-depan-kiri${akhir}`]])).not.toBeNull();
    const [baharu, lama] = [g, bahagian(sedan, "sedan")].map((x) => x[`badan${akhir}`].boundingBox as THREE.Box3);
    expect(baharu.max.y).toBeGreaterThan(lama.max.y + 0.1);
  }
  const { uv } = g.badan.attributes;
  const petak = new Set(Array.from({ length: uv.count }, (_, i) => Math.floor(uv.getX(i) * PETAK)));
  expect(petak.has(14)).toBe(true);
});
