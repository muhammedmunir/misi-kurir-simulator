import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buangBarang, buatTimbunan, buatTroli, gabung } from "./barang-gudang";
import { tembusRak } from "./pandangan";
import { buangPelanggar, tambahPelanggar } from "./player/colliders";
import { playerMutable } from "./player/state";
import type { Rect } from "./world-collision";

const kotak = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Ruang setempat gudang: pintu di −z, lorong tengah |x| < 2.7 dibiarkan kosong. */
const RAK = { x: -9.35, z: 3.1, d: 3.4 };
const KAUNTER = { x: 6.6, z: 2.6 };
const TALI = { x: 4.7, dari: -4.6, ke: 1.2 };
const TINGGI_TALI = 0.78;
const TROLI = { x: 6, z: -5.2 };

/** Pelanggar bagi perabot setiap tahap; ia dibuang bersama perabot apabila bertukar simpanan atau masuk online. */
const PELANGGAR: readonly (readonly Rect[])[] = (
  [
    [RAK.x, RAK.z, 0.8, RAK.d],
    [KAUNTER.x, KAUNTER.z, 2.6, 0.8],
    [TALI.x, (TALI.dari + TALI.ke) / 2, 0.8, TALI.ke - TALI.dari],
  ] as const
).map(([x, z, w, d]) => [
  {
    minX: WAREHOUSE.center.x + x - w / 2,
    maxX: WAREHOUSE.center.x + x + w / 2,
    minZ: WAREHOUSE.center.z + z - d / 2,
    maxZ: WAREHOUSE.center.z + z + d / 2,
  },
]);

function rakDinding(besi: THREE.BufferGeometry[], kayu: THREE.BufferGeometry[], kadbod: THREE.BufferGeometry[]) {
  const { x, z, d } = RAK;
  for (const e of [-1, 0, 1])
    for (const f of [-0.36, 0.36]) besi.push(kotak(0.06, 2.7, 0.06, x + f, 1.41, z + (e * d) / 2));
  for (let i = 0; i < 4; i++) {
    const y = 0.3 + i * 0.75;
    kayu.push(kotak(0.76, 0.04, d, x, y, z));
    for (let j = 0; j < 5; j++) {
      if ((i * 3 + j) % 7 === 5) continue;
      const [w, h, t] = [0.44 + ((i + j) % 3) * 0.06, 0.26 + ((i * 2 + j) % 3) * 0.08, 0.42 + ((j * 2 + i) % 3) * 0.05];
      kadbod.push(kotak(w, h, t, x + 0.03, y + 0.02 + h / 2, z - d / 2 + 0.36 + j * 0.67));
    }
  }
}

function kaunterEkspres(b: Record<"kayu" | "gelap" | "aksen" | "kadbod", THREE.BufferGeometry[]>) {
  const { x, z } = KAUNTER;
  b.gelap.push(kotak(2.5, 0.92, 0.68, x, 0.52, z), kotak(0.4, 0.26, 0.03, x + 0.7, 1.24, z + 0.1));
  b.kayu.push(kotak(2.6, 0.05, 0.8, x, 1.0, z));
  b.aksen.push(kotak(2.52, 0.2, 0.02, x, 0.76, z - 0.35), kotak(2.5, 0.42, 0.06, x, 2.55, z));
  for (const s of [-1, 1]) b.gelap.push(kotak(0.05, 1.5, 0.05, x + s * 1.18, 1.78, z));
  b.kadbod.push(kotak(0.42, 0.26, 0.34, x - 0.8, 1.16, z), kotak(0.34, 0.2, 0.3, x - 0.3, 1.13, z + 0.05));
}

function penyisih(b: Record<"gelap" | "besi" | "aksen", THREE.BufferGeometry[]>) {
  const { x, dari, ke } = TALI;
  const panjang = ke - dari;
  const z = (dari + ke) / 2;
  b.gelap.push(kotak(0.6, 0.05, panjang, x, TINGGI_TALI, z));
  for (const s of [-1, 1]) {
    b.besi.push(kotak(0.05, 0.16, panjang, x + s * 0.34, TINGGI_TALI + 0.02, z));
    for (let i = 0; i <= 4; i++)
      b.besi.push(
        kotak(0.05, TINGGI_TALI, 0.05, x + s * 0.33, TINGGI_TALI / 2 + 0.05, dari + 0.1 + (i * (panjang - 0.2)) / 4),
      );
  }
  // Gerbang pengimbas di tengah tali.
  for (const s of [-1, 1]) b.aksen.push(kotak(0.1, 1.7, 0.36, x + s * 0.46, 0.9, z));
  b.aksen.push(kotak(1.02, 0.18, 0.36, x, 1.82, z));
}

const BIL_TALI = 5;
const LAJU_TALI = 0.45;

/** Perabot baharu yang kelihatan selepas setiap naik taraf gudang. */
export function AlatGudang({ tahap }: { tahap: number }) {
  const a = useMemo(() => {
    const g = {
      besi: [] as THREE.BufferGeometry[],
      kayu: [] as THREE.BufferGeometry[],
      kadbod: [] as THREE.BufferGeometry[],
      gelap: [] as THREE.BufferGeometry[],
      aksen: [] as THREE.BufferGeometry[],
    };
    rakDinding(g.besi, g.kayu, g.kadbod);
    if (tahap >= 2) kaunterEkspres(g);
    if (tahap >= 3) penyisih(g);
    const warna = { besi: "#2f5f86", kayu: "#a9855a", kadbod: "#b98b55", gelap: "#33393b", aksen: "#d98a12" };
    const akar = new THREE.Group();
    akar.name = "gudang-naik-taraf";
    const bahan: THREE.Material[] = [];
    for (const [nama, senarai] of Object.entries(g) as [keyof typeof g, THREE.BufferGeometry[]][]) {
      if (!senarai.length) continue;
      const m = new THREE.MeshStandardMaterial({ color: warna[nama], roughness: 0.75 });
      tembusRak(m);
      bahan.push(m);
      const mesh = new THREE.Mesh(gabung(senarai), m);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      akar.add(mesh);
    }
    const bergerak: THREE.Group[] = [];
    if (tahap >= 3) {
      for (let i = 0; i < BIL_TALI; i++) {
        const p = buatTimbunan(1);
        p.scale.setScalar(0.85 + (i % 3) * 0.12);
        p.rotation.y = (i % 2 ? 1 : -1) * 0.12;
        bergerak.push(p);
        akar.add(p);
      }
      const troli = buatTroli(false);
      troli.position.set(TROLI.x, 0.06, TROLI.z);
      troli.rotation.y = 0.5;
      akar.add(troli);
    }
    return { akar, bergerak, bahan };
  }, [tahap]);
  useEffect(() => {
    const kotak = PELANGGAR.slice(0, tahap).flat();
    tambahPelanggar(kotak);
    return () => buangPelanggar(kotak);
  }, [tahap]);
  useEffect(
    () => () => {
      buangBarang(a.akar);
      for (const b of a.bahan) b.dispose();
    },
    [a],
  );
  useFrame(({ clock }) => {
    const p = playerMutable.pos;
    a.akar.visible = Math.hypot(p.x - WAREHOUSE.center.x, p.z - WAREHOUSE.center.z) < 70;
    if (!a.akar.visible) return;
    const panjang = TALI.ke - TALI.dari - 0.5;
    for (const [i, k] of a.bergerak.entries()) {
      const s = (clock.elapsedTime * LAJU_TALI + (i * panjang) / BIL_TALI) % panjang;
      k.position.set(TALI.x, TINGGI_TALI + 0.03 + 0.13 * k.scale.y, TALI.ke - 0.25 - s);
    }
  });
  return <primitive object={a.akar} position={[WAREHOUSE.center.x, 0, WAREHOUSE.center.z]} />;
}
