/**
 * Stesen cas dan tukar bateri — Pelan 053 D.
 *
 * Kumpulan bernama `station.id` berpusat pada kedudukan stesen, dengan bahagian
 * hadapan (+z setempat) menghadap jalan terdekat. Bahasa rupa sama seperti
 * stesen minyak (053 C), tetapi aksen hijau kebiruan `#228d79`. Tiga mesh bahan:
 * pejal (warna bucu), kaca (jika ada) dan tanda/lampu bertekstur atlas. Tiada
 * `pointLight`; lampu, skrin dan jalur status menyala waktu malam melalui
 * `dayPhase(...).lampsOn` yang dibaca dalam `useFrame`.
 */
import { useGameStateStore } from "@/store/gamestate";
import { CHARGE_STATIONS, type ChargeStation } from "@/vehicles/charge-stations";
import { dayPhase } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { MeshStandardMaterial } from "three";
import {
  type AtlasRegion,
  SIGN_DAY_EMISSIVE,
  StationBuilder,
  makeStationAtlas,
  stationEmissive,
  stepLampFade,
} from "./station-geometry";

const ATLAS_W = 256;
const ATLAS_H = 768;
const SIGN_REGION: AtlasRegion = { x: 0, y: 0, w: 256, h: 88 };
const SCREEN_REGION: AtlasRegion = { x: 0, y: 88, w: 256, h: 120 };
const LAMP_REGION: AtlasRegion = { x: 0, y: 208, w: 256, h: 112 };
const STATUS_REGION: AtlasRegion = { x: 0, y: 320, w: 256, h: 96 };
const FLOOR_REGION: AtlasRegion = { x: 0, y: 416, w: 256, h: 352 };

const TEAL = "#228d79";
const TEAL_DARK = "#176e5f";
const TEAL_LIGHT = "#8fd9cb";
const CONCRETE = "#8b8f88";
const CONCRETE_DARK = "#6f746d";
const METAL = "#8f999c";
const METAL_DARK = "#4a5458";
const BODY = "#e6e3da";
const SHELL = "#d9ddd6";
const DARK = "#2c3436";
const BLACK = "#1d1f22";
const RUBBER = "#2a2f31";
const LINE = "#e9e5d8";

/** Putaran kumpulan supaya +z setempat menghadap jalan grid terdekat. */
export function facingRotation({ position }: ChargeStation): number {
  const roadX = Math.round(position.x / 40) * 40;
  const roadZ = Math.round(position.z / 40) * 40;
  const gapX = Math.abs(position.x - roadX);
  const gapZ = Math.abs(position.z - roadZ);
  if (gapX < gapZ) return roadX < position.x ? -Math.PI / 2 : Math.PI / 2;
  return roadZ < position.z ? Math.PI : 0;
}

function drawAtlas(ctx: CanvasRenderingContext2D, station: ChargeStation) {
  // Papan nama: latar aksen hijau kebiruan, nama stesen (dua baris jika panjang).
  ctx.fillStyle = TEAL;
  ctx.fillRect(0, 0, 256, 88);
  ctx.fillStyle = TEAL_DARK;
  ctx.fillRect(0, 0, 256, 7);
  ctx.fillRect(0, 81, 256, 7);
  ctx.fillStyle = "#f2f1ec";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = station.name.split(" ");
  if (words.length > 2) {
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(words.slice(0, 2).join(" "), 128, 30, 236);
    ctx.fillText(words.slice(2).join(" "), 128, 61, 236);
  } else {
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(station.name, 128, 46, 236);
  }

  // Skrin: latar gelap, bingkai dan teks hijau kebiruan.
  ctx.fillStyle = "#12302a";
  ctx.fillRect(0, 88, 256, 120);
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 94, 240, 108);
  ctx.fillStyle = "#7ff0c4";
  ctx.font = "bold 42px sans-serif";
  ctx.fillText(station.kind === "cas" ? "CAS EV" : "TUKAR", 128, 134, 216);
  ctx.fillStyle = "#d7f7ea";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(station.kind === "cas" ? "SEDIA" : "8 SLOT", 128, 176, 216);

  // Panel lampu: putih sejuk (dikedarkan oleh emissiveIntensity waktu malam).
  const lamp = ctx.createLinearGradient(0, 208, 0, 320);
  lamp.addColorStop(0, "#f4fbf8");
  lamp.addColorStop(1, "#d9f3ec");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 208, 256, 112);

  // Jalur status: hijau kebiruan terang.
  const status = ctx.createLinearGradient(0, 320, 0, 416);
  status.addColorStop(0, "#8ff2dc");
  status.addColorStop(0.5, "#3fd1b3");
  status.addColorStop(1, "#8ff2dc");
  ctx.fillStyle = status;
  ctx.fillRect(0, 320, 256, 96);

  // Lantai bercahaya di bawah kanopi: kolam cahaya lutsinar, pudar ke sifar di tepi.
  ctx.clearRect(0, 416, 256, 352);
  const pool = ctx.createRadialGradient(128, 592, 0, 128, 592, 170);
  pool.addColorStop(0, "rgba(232,250,244,0.62)");
  pool.addColorStop(0.4, "rgba(206,232,224,0.38)");
  pool.addColorStop(0.75, "rgba(186,208,200,0.12)");
  pool.addColorStop(1, "rgba(186,208,200,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 416, 256, 352);
}

/** Bar rata pada lantai antara dua titik (x, z) dalam satah mendatar. */
function floorBar(b: StationBuilder, x1: number, z1: number, x2: number, z2: number, width: number, hex: string) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  // Putaran Y positif memetakan +x ke −z; sudut diukur dalam satah XZ.
  b.box(length + width * 0.4, 0.02, width, (x1 + x2) / 2, 0.09, (z1 + z2) / 2, hex, Math.atan2(-dz, dx));
}

function wheelStop(b: StationBuilder, x: number, z: number) {
  b.rounded(0.62, 0.13, 0.18, 0.03, x, 0.145, z, RUBBER);
  b.box(0.5, 0.012, 0.06, x, 0.216, z, TEAL_LIGHT);
}

function parkingBay(b: StationBuilder, back: number, front: number) {
  const x = 1.8;
  const mid = (front + back) / 2;
  for (const side of [-x, x]) b.box(0.1, 0.02, front - back, side, 0.09, mid, LINE);
  b.box(2 * x + 0.1, 0.02, 0.1, 0, 0.09, front, LINE);
  b.box(2 * x + 0.1, 0.02, 0.1, 0, 0.09, back, LINE);
}

function chargingPost(b: StationBuilder, cx: number, cz: number) {
  const inner = cx > 0 ? -1 : 1;
  // Pelapik konkrit, tapak gelap, badan dan penutup (jumlah 1.7 m).
  b.box(0.9, 0.14, 0.7, cx, 0.15, cz, CONCRETE_DARK);
  b.box(0.6, 0.08, 0.46, cx, 0.26, cz, DARK);
  b.rounded(0.55, 1.12, 0.42, 0.045, cx, 0.8, cz, BODY);
  b.box(0.57, 0.14, 0.44, cx, 0.62, cz, TEAL);
  b.rounded(0.5, 0.34, 0.38, 0.04, cx, 1.53, cz, TEAL);
  // Skrin menghadap kenderaan.
  b.box(0.4, 0.26, 0.04, cx, 1.54, cz + 0.2, DARK);
  b.glowPlane(0.32, 0.18, cx, 1.54, cz + 0.222, SCREEN_REGION);
  // Jalur status emissive pada muka depan badan.
  b.box(0.1, 0.56, 0.02, cx + 0.17, 0.92, cz + 0.215, DARK);
  b.glowPlane(0.06, 0.48, cx + 0.17, 0.92, cz + 0.227, STATUS_REGION);
  // Pemegang (holster) dan penyambung di sisi dalam menghadap petak.
  const hx = cx + inner * 0.32;
  b.box(0.14, 0.32, 0.2, cx + inner * 0.29, 1.1, cz, DARK);
  b.box(0.08, 0.24, 0.1, hx, 1.2, cz + 0.13, "#d9d6cd");
  b.box(0.085, 0.09, 0.105, hx, 1.07, cz + 0.13, TEAL);
  // Kabel tergantung melengkung dari badan ke penyambung.
  b.tube(
    [
      [cx + inner * 0.24, 0.42, cz + 0.06],
      [cx + inner * 0.48, 0.22, cz + 0.12],
      [hx + inner * 0.08, 0.3, cz + 0.2],
      [hx, 0.7, cz + 0.18],
      [hx, 1.02, cz + 0.13],
    ],
    0.028,
    BLACK,
    6,
    10,
  );
}

function buildChargingLot(b: StationBuilder, halfW: number, halfD: number) {
  // Lantai konkrit 8 × 10 m setempat (lot 10 × 8 m dunia selepas diputar).
  b.box(2 * halfW, 0.08, 2 * halfD, 0, 0.04, 0, CONCRETE);
  parkingBay(b, -2.35, 3.05);
  // Simbol kilat di dalam petak.
  const bolt: [number, number, number, number][] = [
    [0.15, 2.86, -0.17, 2.5],
    [-0.17, 2.5, 0.03, 2.5],
    [0.03, 2.5, -0.15, 2.14],
  ];
  for (const [x1, z1, x2, z2] of bolt) floorBar(b, x1, z1, x2, z2, 0.17, TEAL);
  for (const x of [-0.85, 0.85]) wheelStop(b, x, -2.05);

  // 2 pengecas 1.7 m di belakang petak.
  for (const cx of [-1.75, 1.75]) chargingPost(b, cx, -3.6);

  // Kanopi nipis: bawah 4.3 m, papak 0.16 m.
  const under = 4.3;
  const roofZ = -1.4;
  b.box(7.4, 0.16, 6.4, 0, under + 0.08, roofZ, SHELL);
  for (const z of [roofZ - 3.24, roofZ + 3.24]) b.box(7.48, 0.26, 0.08, 0, under + 0.11, z, TEAL);
  for (const x of [-3.74, 3.74]) b.box(0.08, 0.26, 6.48, x, under + 0.11, roofZ, TEAL);
  b.box(7.52, 0.05, 6.52, 0, under, roofZ, TEAL_DARK);
  b.box(7.1, 0.03, 6.1, 0, under - 0.015, roofZ, "#eef1ec");
  for (const x of [-1.8, 1.8]) {
    for (const z of [-3.1, 0.1]) b.glowPlane(1.3, 0.55, x, under - 0.035, z, LAMP_REGION, Math.PI / 2);
  }
  // Lantai bercahaya di bawah kanopi (pudar bersama lampu malam).
  b.glowFloor(7.1, 6.1, 0, 0.082, roofZ, FLOOR_REGION);

  // 4 tiang keluli dengan pelapik konkrit.
  for (const x of [-3.2, 3.2]) {
    for (const z of [-4.2, 1.3]) {
      b.box(0.5, 0.5, 0.5, x, 0.33, z, CONCRETE);
      b.box(0.42, 0.12, 0.42, x, 0.64, z, METAL_DARK);
      b.cylinder(0.13, 0.13, 3.62, x, 2.51, z, METAL, 8);
      b.box(0.34, 0.1, 0.34, x, 4.2, z, TEAL_DARK);
    }
  }
  // Penyongsang suria pada tiang belakang kiri, dengan konduit ke kanopi.
  b.box(0.4, 0.52, 0.16, -3.2, 2.0, -3.99, "#d0d5cf");
  b.box(0.3, 0.07, 0.02, -3.2, 2.1, -3.9, DARK);
  b.cylinder(0.03, 0.03, 1.9, -3.2, 3.3, -4.04, METAL_DARK, 6);

  // Panel suria condong di atas kanopi: 4 × 4 panel.
  const tilt = 0.2;
  for (const z of [-3.88, -2.46, -1.04, 0.38]) {
    for (const x of [-2.52, -0.84, 0.84, 2.52]) {
      b.box(1.56, 0.035, 1.42, x, 4.62, z, METAL, 0, tilt);
      b.box(1.46, 0.02, 1.32, x, 4.637, z, "#1e3a5f", 0, tilt);
    }
  }
  for (const z of [-4.35, 0.85]) b.box(6.8, 0.06, 0.08, 0, 4.49, z, METAL_DARK);

  // Papan nama di hadapan kanan, menghadap jalan. Tiang berhenti di bawah papan.
  const sx = 2.6;
  const sz = 4.4;
  b.box(0.45, 0.3, 0.45, sx, 0.23, sz, CONCRETE);
  b.cylinder(0.08, 0.11, 3.3, sx, 1.95, sz, METAL_DARK, 8);
  b.box(2.4, 0.92, 0.16, sx, 4.15, sz, TEAL);
  b.box(2.46, 0.07, 0.2, sx, 4.63, sz, TEAL_LIGHT);
  b.box(2.46, 0.07, 0.2, sx, 3.67, sz, TEAL_LIGHT);
  b.glowPlane(2.16, 0.74, sx, 4.15, sz + 0.085, SIGN_REGION, 0, 0, true);
}

function slotDoor(b: StationBuilder, x: number, y: number, cz: number) {
  // Bingkai gelap, pintu bulat, pemegang, dua engsel dan lampu status.
  b.box(0.68, 0.74, 0.05, x, y, cz + 0.395, DARK);
  b.rounded(0.6, 0.66, 0.05, 0.02, x, y, cz + 0.415, TEAL);
  b.box(0.04, 0.24, 0.05, x + 0.2, y, cz + 0.452, METAL);
  for (const dy of [-0.24, 0.24]) b.box(0.04, 0.1, 0.03, x - 0.27, y + dy, cz + 0.445, METAL_DARK);
  b.box(0.24, 0.08, 0.02, x - 0.12, y + 0.22, cz + 0.445, DARK);
  b.glowPlane(0.2, 0.05, x - 0.12, y + 0.22, cz + 0.457, STATUS_REGION);
}

function buildSwapLot(b: StationBuilder, halfW: number, halfD: number) {
  // Lantai konkrit 10 × 8 m.
  b.box(2 * halfW, 0.08, 2 * halfD, 0, 0.04, 0, CONCRETE);
  parkingBay(b, -2.25, 3.0);
  for (const x of [-0.85, 0.85]) wheelStop(b, x, -1.95);

  // Kabinet 8 slot: 2 baris × 4 lajur, berpusat x = 0 di belakang petak.
  const cz = -2.8;
  b.box(6.4, 0.12, 1.1, 0, 0.14, cz - 0.02, CONCRETE_DARK);
  b.rounded(6.0, 2.4, 0.8, 0.06, 0, 1.4, cz, SHELL);
  b.box(6.05, 0.25, 0.84, 0, 0.325, cz, DARK);
  b.box(6.2, 0.12, 0.98, 0, 2.66, cz, TEAL);
  b.box(6.24, 0.04, 1.02, 0, 2.74, cz, TEAL_DARK);
  for (const x of [-2.1, -0.7, 0.7, 2.1]) {
    for (const y of [0.9, 1.64]) slotDoor(b, x, y, cz);
  }
  // Skrin utama pada jalur atas kabinet.
  b.box(0.94, 0.54, 0.05, 0, 2.28, cz + 0.41, DARK);
  b.glowPlane(0.86, 0.48, 0, 2.28, cz + 0.437, SCREEN_REGION);

  // Tudung hujan dan lampu bawahnya.
  b.box(6.2, 0.1, 1.3, 0, 2.81, cz + 0.25, TEAL);
  b.box(6.24, 0.1, 0.06, 0, 2.81, cz + 0.9, TEAL_DARK);
  for (const x of [-1.5, 1.5]) b.glowPlane(0.9, 0.4, x, 2.755, cz + 0.45, LAMP_REGION, Math.PI / 2);
  // Gris pengudaraan di sisi kanan kabinet.
  for (const y of [0.85, 1.1, 1.35]) b.box(0.04, 0.06, 0.46, 3.0, y, cz, METAL_DARK);

  // Papan nama di hadapan kanan, menghadap jalan. Tiang berhenti di bawah papan.
  const sx = 3.4;
  const sz = 3.2;
  b.box(0.45, 0.3, 0.45, sx, 0.23, sz, CONCRETE);
  b.cylinder(0.09, 0.11, 3.05, sx, 1.905, sz, METAL_DARK, 8);
  b.box(2.8, 1.02, 0.16, sx, 4.32, sz, TEAL);
  b.box(2.86, 0.07, 0.2, sx, 4.86, sz, TEAL_LIGHT);
  b.box(2.86, 0.07, 0.2, sx, 3.78, sz, TEAL_LIGHT);
  b.glowPlane(2.56, 0.88, sx, 4.32, sz + 0.085, SIGN_REGION, 0, 0, true);
}

export function buildStation(station: ChargeStation) {
  const rotationY = facingRotation(station);
  const sideways = Math.abs(Math.sin(rotationY)) > 0.5;
  const halfW = sideways ? station.halfZ : station.halfX;
  const halfD = sideways ? station.halfX : station.halfZ;
  const b = new StationBuilder(ATLAS_W, ATLAS_H);
  if (station.kind === "cas") buildChargingLot(b, halfW, halfD);
  else buildSwapLot(b, halfW, halfD);
  const { solid, glass, glow, shop } = b.build();
  shop.dispose();
  return { rotationY, solid, glass, glow };
}

function ChargeStationMesh({ station }: { station: ChargeStation }) {
  const built = useMemo(() => buildStation(station), [station]);
  const atlas = useMemo(() => makeStationAtlas(ATLAS_W, ATLAS_H, (ctx) => drawAtlas(ctx, station)), [station]);
  const { rotationY, solid, glass, glow } = built;
  const lampMaterial = useRef<MeshStandardMaterial>(null);
  const signMaterial = useRef<MeshStandardMaterial>(null);
  const lampFade = useRef(0);

  useEffect(
    () => () => {
      solid.dispose();
      glass.dispose();
      glow.dispose();
      atlas.dispose();
    },
    [solid, glass, glow, atlas],
  );

  useFrame((_state, delta) => {
    const on = dayPhase(useGameStateStore.getState().worldMinutes).lampsOn;
    const next = stepLampFade(lampFade.current, on, delta);
    if (next !== lampFade.current) {
      lampFade.current = next;
      if (lampMaterial.current) lampMaterial.current.emissiveIntensity = stationEmissive(next, false);
      if (signMaterial.current) signMaterial.current.emissiveIntensity = stationEmissive(next, true);
    }
  });

  return (
    <group name={station.id} position={[station.position.x, 0, station.position.z]} rotation={[0, rotationY, 0]}>
      <mesh geometry={solid}>
        <meshStandardMaterial vertexColors roughness={0.62} metalness={0.18} />
      </mesh>
      <mesh geometry={glow}>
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

export function ChargeStationMeshes() {
  return CHARGE_STATIONS.map((station) => <ChargeStationMesh key={station.id} station={station} />);
}
