/**
 * Stesen Minyak Bandar — Pelan 053 C.
 *
 * Kumpulan `stesen-minyak` berpusat pada kedudukan stesen (−20, 0, −132), +z
 * menghadap jalan z = −120. Empat mesh bahan: pejal (cat, konkrit, logam —
 * warna bucu), kaca kedai, tanda/lampu bertekstur, dan pejal kedai (pudar ke
 * 0.25 apabila segmen kamera → kepala pemain memotong kotak kedai). Tiada
 * `pointLight`; lampu kanopi menyala waktu malam melalui `dayPhase(...).lampsOn`,
 * dibaca dalam `useFrame` (tiada render semula React setiap bingkai).
 */
import { useGameStateStore } from "@/store/gamestate";
import { PETROL_PRICE_PER_L } from "@/vehicles/catalog";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { dayPhase } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, type MeshStandardMaterial, SRGBColorSpace } from "three";
import { playerState } from "./PlayerController";
import { useLitupKabut } from "./kabut";
import {
  type AtlasRegion,
  SIGN_DAY_EMISSIVE,
  StationBuilder,
  makeStationAtlas,
  segmentIntersectsBox,
  shopBox,
  stationEmissive,
} from "./station-geometry";

const ATLAS_W = 256;
const ATLAS_H = 512;
const PRICE_REGION: AtlasRegion = { x: 0, y: 0, w: 256, h: 224 };
const SHOP_REGION: AtlasRegion = { x: 0, y: 224, w: 256, h: 96 };
const LAMP_REGION: AtlasRegion = { x: 0, y: 320, w: 60, h: 84 };
const PUMP_REGION: AtlasRegion = { x: 68, y: 322, w: 186, h: 80 };
const FLOOR_REGION: AtlasRegion = { x: 0, y: 404, w: 256, h: 108 };

function drawAtlas(ctx: CanvasRenderingContext2D) {
  // Papan harga: hijau gudang dengan jalur ambar, nama stesen dan harga sebenar.
  ctx.fillStyle = "#173e35";
  ctx.fillRect(0, 0, 256, 224);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 202, 256, 22);
  ctx.fillStyle = "#f2f1ec";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("Stesen Minyak", 128, 58, 236);
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("Bandar", 128, 92, 236);
  ctx.fillStyle = "#ffd27a";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText(`RM${PETROL_PRICE_PER_L.toFixed(2)}`, 128, 140, 236);
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("SE LITER", 128, 180, 236);

  // Papan nama kedai: coklat hangat, teks krim.
  ctx.fillStyle = "#433228";
  ctx.fillRect(0, 224, 256, 96);
  ctx.fillStyle = "#fff8e7";
  ctx.font = "bold 44px sans-serif";
  ctx.fillText("Kedai Stesen", 128, 272, 236);

  // Panel lampu: putih panas (dikedarkan oleh emissiveIntensity waktu malam).
  const glow = ctx.createLinearGradient(0, 320, 0, 404);
  glow.addColorStop(0, "#fff4d6");
  glow.addColorStop(1, "#ffe7a8");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 320, 256, 84);
  ctx.fillStyle = "#122925";
  ctx.fillRect(64, 320, 192, 84);
  ctx.fillStyle = "#98efcb";
  ctx.font = "bold 39px monospace";
  ctx.fillText(`RM ${PETROL_PRICE_PER_L.toFixed(2)}`, 160, 348, 170);
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("PETROL / L", 160, 386, 168);

  // Lantai bercahaya di bawah kanopi: kolam cahaya lutsinar, pudar ke sifar di tepi.
  ctx.clearRect(0, 404, 256, 108);
  const pool = ctx.createRadialGradient(128, 458, 0, 128, 458, 118);
  pool.addColorStop(0, "rgba(255,236,196,0.62)");
  pool.addColorStop(0.4, "rgba(244,222,176,0.38)");
  pool.addColorStop(0.75, "rgba(232,210,170,0.12)");
  pool.addColorStop(1, "rgba(232,210,170,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 404, 256, 108);
}

export function buildFuelStation() {
  const b = new StationBuilder(ATLAS_W, ATLAS_H);
  const green = "#173e35";
  const amber = "#f59e0b";
  const concrete = "#8b8f88";
  const concreteDark = "#6f746d";
  const metal = "#8f999c";
  const metalDark = "#4a5458";
  const pumpBody = "#e6e3da";
  const pumpDark = "#2c3436";
  const yellow = "#f2c230";
  const black = "#1d1f22";
  const wall = "#e2d6bf";
  const trim = "#6f5b45";

  // Lantai konkrit 14 × 12 m, laluan masuk/keluar dan garisan.
  b.box(14, 0.08, 12, 0, 0.04, 0, concrete);
  b.box(14.2, 0.04, 0.35, 0, 0.1, 5.8, concreteDark);
  for (const x of [-4.6, 4.6]) {
    b.box(0.22, 0.02, 11.2, x, 0.095, 0, "#e9e5d8");
  }
  // Anak panah arah masuk (+z → −z) pada dua lorong.
  for (const x of [-4.6, 4.6]) {
    b.box(0.16, 0.02, 1.3, x, 0.095, 3.4, "#e9e5d8");
    b.box(0.16, 0.02, 0.55, x - 0.28, 0.095, 2.7, "#e9e5d8", Math.PI / 4);
    b.box(0.16, 0.02, 0.55, x + 0.28, 0.095, 2.7, "#e9e5d8", -Math.PI / 4);
  }

  // Kanopi 11 × 7.5 m: bawah 4.4 m, tebal 0.5 m (atas 4.9 m).
  const under = 4.4;
  b.box(11, 0.5, 7.5, 0, under + 0.25, 0, green);
  // Fasia: jalur ambar keliling dan jalur hijau cerah bawah.
  for (const z of [-3.76, 3.76]) b.box(11, 0.14, 0.04, 0, under + 0.38, z, amber);
  for (const x of [-5.51, 5.51]) b.box(0.04, 0.14, 7.5, x, under + 0.38, 0, amber);
  b.box(11.06, 0.1, 7.56, 0, under + 0.05, 0, "#0b8f5a");
  // Siling cerah di bawah kanopi (papak tipis, panel lampu berasingan).
  b.box(10.6, 0.04, 7.1, 0, under - 0.02, 0, "#f0ead9");
  for (const x of [-3.6, 0, 3.6]) {
    for (const z of [-2.2, 2.2]) {
      b.glowPlane(1.5, 0.75, x, under - 0.05, z, LAMP_REGION, Math.PI / 2);
    }
  }

  // 2 tiang di x ±3.8, 0.35 m, logam, pelapik konkrit 0.9 m.
  for (const x of [-3.8, 3.8]) {
    b.box(0.7, 0.9, 0.7, x, 0.45, 0, "#8b8f88");
    b.box(0.58, 0.18, 0.58, x, 0.99, 0, metalDark);
    b.cylinder(0.175, 0.175, under - 1.0, x, 1.0 + (under - 1.0) / 2, 0, metal, 12);
    b.box(0.5, 0.12, 0.5, x, under - 0.06, 0, "#0b8f5a");
  }

  // 2 pulau pam: pelapik konkrit 1.2 × 2.6 × 0.15 m di x ±2.05.
  for (const x of [-2.05, 2.05]) {
    b.box(1.2, 0.15, 2.6, x, 0.115, 0, "#9a9e96");
    // Palang pelindung kuning-hitam di hujung z ±1.45.
    for (const z of [-1.45, 1.45]) {
      for (const side of [-1, 1]) {
        const xx = x + side * 0.385;
        b.cylinder(0.094, 0.104, 0.055, xx, 0.113, z, metalDark);
        for (let i = 0; i < 4; i++) b.cylinder(0.052, 0.052, 0.159, xx, 0.22 + i * 0.159, z, i % 2 ? black : yellow);
      }
      b.tube(
        [
          [x - 0.385, 0.775, z],
          [x - 0.35, 0.896, z],
          [x - 0.23, 0.92, z],
          [x + 0.23, 0.92, z],
          [x + 0.35, 0.896, z],
          [x + 0.385, 0.775, z],
        ],
        0.052,
        yellow,
        8,
        16,
      );
    }

    // Pam 1.6 m: plinth, badan, bingkai atas, skrin, 2 muncung dengan pemegang, hos.
    b.box(0.62, 0.1, 0.52, x, 0.24, 0, pumpDark);
    b.rounded(0.56, 0.98, 0.46, 0.04, x, 0.78, 0, pumpBody);
    b.rounded(0.5, 0.42, 0.4, 0.03, x, 1.48, 0, green);
    b.box(0.6, 0.08, 0.48, x, 1.72, 0, metalDark);
    // Skrin digital menghadap +z (jalan) dan −z.
    for (const facing of [1, -1]) {
      b.box(0.36, 0.2, 0.04, x, 1.48, facing * 0.21, "#12302a");
      b.glowPlane(0.337, 0.161, x, 1.48, facing * 0.232, PUMP_REGION, 0, facing === 1 ? 0 : Math.PI, true);
      // Panel label ambar di badan bawah
      b.box(0.34, 0.2, 0.03, x, 0.86, facing * 0.235, amber);
    }
    // 2 muncung dengan pemegang (sisi x luar dan dalam antara pam).
    // Muncung dan hos sisi dalam dilukis oleh `HosStesen`, kerana kurier mengambilnya.
    for (const side of [-1, 1]) {
      const nx = x + side * 0.36;
      // Pemegang (holster) pada badan.
      b.box(0.1, 0.26, 0.16, nx - side * 0.06, 1.24, 0, pumpDark);
      if (side === -Math.sign(x)) continue;
      // Muncung: batang dan tombol.
      b.box(0.06, 0.2, 0.06, nx, 1.18, 0, metal);
      b.box(0.1, 0.07, 0.1, nx, 1.05, 0, amber);
      // Hos melengkung (TubeGeometry, 6 segi radial) dari sisi pam ke muncung.
      b.tube(
        [
          [x + side * 0.28, 0.72, 0],
          [x + side * 0.55, 0.5, 0],
          [x + side * 0.5, 0.82, 0],
          [nx, 1.05, 0],
        ],
        0.03,
        black,
        6,
        10,
      );
    }
  }

  // Papan tanda harga di (−6, +4.6), tinggi 5 m, menghadap +z (jalan).
  // Tiang berhenti di bawah papan (y 3.55) supaya tidak menembusi muka papan.
  b.box(0.5, 0.3, 0.5, -6, 0.15, 4.6, concrete);
  b.cylinder(0.1, 0.12, 3.2, -6, 1.9, 4.6, metalDark, 8);
  b.box(2.3, 1.5, 0.16, -6, 4.3, 4.6, green);
  b.box(2.42, 0.08, 0.22, -6, 5.06, 4.6, amber);
  b.box(2.42, 0.06, 0.22, -6, 3.54, 4.6, amber);
  b.glowPlane(2.1, 1.3, -6, 4.3, 4.7, PRICE_REGION, 0, 0, true);
  // Bahagian belakang papan: panel hijau.
  b.box(2.3, 1.5, 0.04, -6, 4.3, 4.51, green);

  // Kedai 8 × 4 × 3.2 m di z = −9 (belakang lantai, hadapan +z ke arah pam);
  // geometri pejal kedai masuk mesh sendiri supaya boleh dipudar.
  const sz = -9;
  b.shopBegin();
  b.box(8, 3.2, 4, 0, 1.6, sz, wall);
  // Parapet bumbung dan penutup.
  b.box(8.3, 0.28, 4.3, 0, 3.34, sz, trim);
  b.box(8.0, 0.08, 4.0, 0, 3.52, sz, "#cbbb9f");
  // Bingkai sudut dan lapik bawah.
  for (const x of [-4, 4]) {
    for (const z of [sz - 2, sz + 2]) b.box(0.22, 3.2, 0.22, x, 1.6, z, trim);
  }
  b.box(8.1, 0.28, 4.1, 0, 0.14, sz, concreteDark);
  // Pintu kaca dua daun (hadapan tengah) dan tingkap kaca lebar.
  const front = sz + 2.02;
  b.box(2.1, 2.3, 0.12, 0, 1.3, front, trim);
  b.glassBox(0.9, 2.1, 0.06, -0.48, 1.27, front + 0.03);
  b.glassBox(0.9, 2.1, 0.06, 0.48, 1.27, front + 0.03);
  b.box(0.06, 2.1, 0.1, 0, 1.27, front + 0.04, trim);
  for (const x of [-2.55, 2.55]) {
    b.box(2.4, 1.5, 0.12, x, 1.95, front, trim);
    b.glassBox(2.2, 1.3, 0.06, x, 1.95, front + 0.03);
    b.box(0.08, 1.3, 0.08, x, 1.95, front + 0.04, trim);
  }
  // Papan nama "Kedai Stesen" di atas pintu, atas bingkai ambar.
  b.box(3.3, 0.8, 0.16, 0, 3.0, front + 0.02, "#433228");
  b.box(0.8, 0.12, 0.14, 0, 3.52, front + 0.02, "#433228");
  b.glowPlane(3.1, 0.68, 0, 3.0, front + 0.11, SHOP_REGION, 0, 0, true);
  // Penghawa dingin dan paip di dinding sisi (butiran kecil).
  b.box(0.75, 0.5, 0.3, 4.15, 2.35, sz - 0.8, metal);
  b.cylinder(0.04, 0.04, 2.8, 4.06, 1.4, sz - 0.8, metalDark, 6);
  for (const side of [-1, 1]) {
    b.box(0.05, 0.38, 0.09, side * 0.117, 1.14, front + 0.13, metal);
    b.box(2.58, 0.09, 0.28, side * 2.54, 1.17, front + 0.09, concrete);
    b.box(2.67, 0.102, 0.65, side * 2.54, 2.78, front + 0.23, trim, 0, 0.12);
    b.box(0.14, 1.14, 1.97, side * 4, 1.92, sz, trim);
    for (const dz of [-0.48, 0.48]) b.glassBox(0.06, 0.96, 0.85, side * 4.08, 1.92, sz + dz);
    b.box(0.15, 3.29, 0.13, side * 3.78, 1.64, sz - 2.08, metal);
  }
  b.box(1.21, 2.19, 0.18, 0, 1.1, sz - 2, trim);
  b.box(0.056, 0.31, 0.09, 0.46, 1.18, sz - 2.12, metal);
  for (let j = 0; j < 5; j++) b.box(0.024, 0.04, 0.26, 4.31, 2.21 + j * 0.074, sz - 0.8, trim);
  b.shopEnd();

  // Lantai bercahaya di bawah kanopi (pudar bersama lampu malam).
  b.glowFloor(10.6, 7.1, 0, 0.082, 0, FLOOR_REGION);

  return b.build();
}

function FuelStationMesh({ position }: { position: { x: number; z: number } }) {
  const built = useMemo(buildFuelStation, []);
  const { solid, glass, glow, shop } = built;
  const shopHover = useMemo(() => shopBox(0.3), []);
  const atlas = useMemo(makeAtlas, []);
  const lampMaterial = useRef<MeshStandardMaterial>(null);
  const signMaterial = useRef<MeshStandardMaterial>(null);
  const shopMaterial = useRef<MeshStandardMaterial>(null);
  const obstruction = useRef(0);
  const glassMaterial = useRef<MeshStandardMaterial>(null);
  const lampFade = useRef(0);
  const litup = useLitupKabut<Group>(14);

  useEffect(
    () => () => {
      solid.dispose();
      glass.dispose();
      glow.dispose();
      shop.dispose();
      atlas.dispose();
    },
    [solid, glass, glow, shop, atlas],
  );

  useFrame((state, delta) => {
    const on = dayPhase(useGameStateStore.getState().worldMinutes).lampsOn ? 1 : 0;
    const next = lampFade.current + Math.sign(on - lampFade.current) * Math.min(delta, Math.abs(on - lampFade.current));
    if (next !== lampFade.current) {
      lampFade.current = next;
      if (lampMaterial.current) lampMaterial.current.emissiveIntensity = stationEmissive(next, false);
      if (signMaterial.current) signMaterial.current.emissiveIntensity = stationEmissive(next, true);
    }
    // Kedai antara kamera dan kepala pemain: pudarkan mesh kedai sahaja.
    const c = state.camera.position;
    const head = playerState.getCameraPosition();
    const fade = segmentIntersectsBox(
      { x: c.x - position.x, y: c.y, z: c.z - position.z },
      { x: head.x - position.x, y: head.y + 1, z: head.z - position.z },
      shopHover,
    );
    // Buka pandangan serta-merta. Pulihkan dinding dan kaca bersama-sama
    // dalam 0.2 s supaya gerakan kecil di bucu tidak menyebabkan kelipan.
    const level = fade ? 1 : Math.max(0, obstruction.current - delta * 5);
    if (level === obstruction.current) return;
    obstruction.current = level;
    const mix = level * level * (3 - 2 * level);
    const shopSurface = shopMaterial.current;
    if (shopSurface) {
      shopSurface.opacity = 1 - 0.75 * mix;
      if (shopSurface.transparent !== level > 0) {
        shopSurface.transparent = level > 0;
        shopSurface.depthWrite = level === 0;
        shopSurface.needsUpdate = true;
      }
    }
    if (glassMaterial.current) glassMaterial.current.opacity = 0.36 - 0.26 * mix;
  });

  return (
    <group ref={litup} name="stesen-minyak" position={[position.x, 0, position.z]}>
      <mesh geometry={solid}>
        <meshStandardMaterial vertexColors roughness={0.62} metalness={0.18} />
      </mesh>
      <mesh geometry={shop}>
        <meshStandardMaterial ref={shopMaterial} vertexColors roughness={0.62} metalness={0.18} />
      </mesh>
      <mesh geometry={glass} userData={{ butiran: true }}>
        <meshStandardMaterial
          ref={glassMaterial}
          color="#a9d6e5"
          roughness={0.12}
          metalness={0.05}
          transparent
          opacity={0.36}
        />
      </mesh>
      <mesh geometry={glow} userData={{ butiran: true }}>
        <meshStandardMaterial
          attach="material-0"
          ref={lampMaterial}
          map={atlas}
          emissiveMap={atlas}
          emissive="#ffffff"
          emissiveIntensity={0}
          roughness={0.4}
          metalness={0}
          transparent
          depthWrite={false}
        />
        <meshStandardMaterial
          attach="material-1"
          ref={signMaterial}
          map={atlas}
          emissiveMap={atlas}
          emissive="#ffffff"
          emissiveIntensity={SIGN_DAY_EMISSIVE}
          roughness={0.4}
          metalness={0}
        />
      </mesh>
    </group>
  );
}

function makeAtlas() {
  const texture = makeStationAtlas(ATLAS_W, ATLAS_H, drawAtlas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function FuelStationMeshes() {
  return FUEL_STATIONS.map(({ name, position }) => <FuelStationMesh key={name} position={position} />);
}
