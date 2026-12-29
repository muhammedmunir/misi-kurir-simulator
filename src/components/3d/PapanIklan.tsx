/** Papan iklan tepi jalan: satu jejaring dan satu bahan untuk semua papan, dikongsi oleh kedua-dua rupa. */
import { useGameStateStore } from "@/store/gamestate";
import { JARAK_TIANG, KAKI_PAPAN, LEBAR_PAPAN, PAPAN_IKLAN, TINGGI_PAPAN } from "@/world/papan-iklan";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pasangHuruf } from "./huruf-muat";

const [W, H] = [1024, 512];
/** Jalur di bawah kanvas untuk tiang dan bingkai. */
const JALUR = 32;
const KELULI = "#565d60";
const HURUF = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';

function lukis(peta: THREE.CanvasTexture) {
  const kanvas = peta.image as HTMLCanvasElement;
  const c = kanvas.getContext("2d");
  if (!c) return;
  c.fillStyle = KELULI;
  c.fillRect(0, 0, kanvas.width, kanvas.height);
  c.textAlign = "center";
  c.textBaseline = "middle";
  PAPAN_IKLAN.forEach(({ tajuk, ayat, latar, tinta }, n) => {
    const y = n * H;
    c.fillStyle = latar;
    c.fillRect(0, y, W, H);
    c.fillStyle = tinta;
    c.fillRect(0, y + H - 122, W, 122);
    const tulis = (teks: string, ty: number, besar: number, tebal: number) => {
      pasangHuruf(c, teks, besar, W - 90, (s) => `${tebal} ${s}px ${HURUF}`);
      c.fillText(teks, W / 2, ty);
    };
    tulis(tajuk, y + (H - 122) / 2 + 8, 210, 800);
    c.fillStyle = latar;
    tulis(ayat, y + H - 58, 62, 700);
  });
  peta.needsUpdate = true;
}

function bina() {
  const kanvas = document.createElement("canvas");
  kanvas.width = W;
  kanvas.height = H * PAPAN_IKLAN.length + JALUR;
  const peta = new THREE.CanvasTexture(kanvas);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 8;
  lukis(peta);
  const keluli = (g: THREE.BufferGeometry) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, JALUR / 2 / kanvas.height);
    return g;
  };
  const bahagian = PAPAN_IKLAN.flatMap(({ x, z, rotY }, n) => {
    const muka = new THREE.BoxGeometry(LEBAR_PAPAN, TINGGI_PAPAN, 0.1);
    const { uv, normal } = muka.attributes;
    const v0 = 1 - ((n + 1) * H) / kanvas.height;
    for (let i = 0; i < uv.count; i++)
      if (Math.abs(normal.getZ(i)) > 0.5) uv.setXY(i, uv.getX(i), v0 + (uv.getY(i) * H) / kanvas.height);
      else uv.setXY(i, 0.5, JALUR / 2 / kanvas.height);
    const y = KAKI_PAPAN + TINGGI_PAPAN / 2;
    const semua: THREE.BufferGeometry[] = [muka.translate(0, y, 0)];
    for (const s of [-1, 1]) {
      const tinggi = KAKI_PAPAN + 0.1;
      semua.push(
        keluli(new THREE.CylinderGeometry(0.1, 0.12, tinggi, 12).translate(s * JARAK_TIANG, tinggi / 2, 0)),
        keluli(new THREE.BoxGeometry(0.12, TINGGI_PAPAN + 0.24, 0.2).translate((s * LEBAR_PAPAN) / 2, y, 0)),
        keluli(new THREE.BoxGeometry(LEBAR_PAPAN, 0.12, 0.2).translate(0, y + (s * (TINGGI_PAPAN + 0.12)) / 2, 0)),
      );
    }
    return semua.map((g) => g.rotateY(rotY).translate(x, 0, z));
  });
  const geometri = mergeGeometries(bahagian);
  for (const g of bahagian) g.dispose();
  const bahan = new THREE.MeshStandardMaterial({
    map: peta,
    roughness: 0.6,
    emissive: "#ffffff",
    emissiveMap: peta,
    emissiveIntensity: 0,
  });
  const mesh = new THREE.Mesh(geometri, bahan);
  mesh.name = "papan-iklan";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, bahan, peta };
}

export function PapanIklan() {
  const { mesh, bahan, peta } = useMemo(bina, []);
  const malam = useGameStateStore((s) => s.worldMinutes >= 19 * 60 || s.worldMinutes < 7 * 60);
  useEffect(() => {
    bahan.emissiveIntensity = malam ? 0.45 : 0;
  }, [bahan, malam]);
  useEffect(() => {
    let ada = true;
    // Kanvas yang dilukis sebelum fon tiba menggunakan huruf gantian.
    void document.fonts?.load(`800 100px ${HURUF}`).then(
      () => ada && lukis(peta),
      () => undefined,
    );
    return () => {
      ada = false;
      mesh.geometry.dispose();
      bahan.dispose();
      peta.dispose();
    };
  }, [mesh, bahan, peta]);
  return <primitive object={mesh} />;
}
