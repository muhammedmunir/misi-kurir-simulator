/** Lapan kereta yang sama dipindahkan supaya jalan sesak atau lapang di sekitar pemain, tanpa menambah lukisan. */
import { ROAD_LINES, WORLD_RING } from "@/components/3d/road-tiles";
import { FOLLOW_GAP, LANE_OFFSET, type NPCTrafficVehicle, liveTraffic, queueTrafficMove } from "@/lib/npc-traffic";
import type { IdCabaran } from "./laluan-pendek";

type Titik = { x: number; z: number };
type Pemain = Titik & { heading: number };
type Tempat = Pick<NPCTrafficVehicle, "position" | "roadAxis" | "roadValue" | "direction">;

const SELANG_MS = 250;
/** Jalan yang dipakai oleh Lorong sempit, dengan sedikit ruang. */
const LORONG = { minX: -100, maxX: 36, minZ: -20, maxZ: 100 };
let terakhir = Number.NEGATIVE_INFINITY;

const dalamLorong = (p: Titik) => p.x > LORONG.minX && p.x < LORONG.maxX && p.z > LORONG.minZ && p.z < LORONG.maxZ;
const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.z - b.z);
const hadapan = (p: Pemain, q: Titik) => (q.x - p.x) * Math.sin(p.heading) + (q.z - p.z) * Math.cos(p.heading);
/** Di jalan yang sama dengan pemain tiada bangunan yang melindungi kereta yang baru muncul. */
const terdedah = (p: Titik, q: Titik) => Math.abs(p.x - q.x) < 9 || Math.abs(p.z - q.z) < 9;

const HAD_JALAN = WORLD_RING - 25;
const rawak = (a: number, b: number) => a + Math.random() * (b - a);

function rawakTempat(): Tempat {
  return diJalan(
    Math.random() < 0.5 ? "x" : "z",
    ROAD_LINES[Math.floor(Math.random() * ROAD_LINES.length)],
    rawak(-HAD_JALAN, HAD_JALAN),
  );
}

function diJalan(roadAxis: "x" | "z", roadValue: number, s: number): Tempat {
  const direction = Math.random() < 0.5 ? 1 : -1;
  return {
    roadAxis,
    roadValue,
    direction,
    position:
      roadAxis === "z"
        ? { x: roadValue + LANE_OFFSET * direction, z: s }
        : { x: s, z: roadValue - LANE_OFFSET * direction },
  };
}

/** Jalan yang sedang dilalui pemain, dan arah tunggangannya di sepanjang jalan itu. */
function jalanPemain(p: Pemain) {
  const utara = Math.abs(Math.cos(p.heading)) > Math.abs(Math.sin(p.heading));
  const lintang = utara ? p.x : p.z;
  return {
    paksi: utara ? ("z" as const) : ("x" as const),
    nilai: ROAD_LINES.reduce((a, b) => (Math.abs(b - lintang) < Math.abs(a - lintang) ? b : a)),
    s: utara ? p.z : p.x,
    arah: Math.sign(utara ? Math.cos(p.heading) : Math.sin(p.heading)) || 1,
  };
}

/** Dua daripada tiga kereta di jalan pemain, selebihnya di jalan simpang yang akan ditemui. */
function tempatSesak(p: Pemain, dari: number): Tempat {
  const j = jalanPemain(p);
  if (Math.random() < 0.67) return diJalan(j.paksi, j.nilai, j.s + j.arah * rawak(dari, dari + 45));
  const simpang = ROAD_LINES.filter((n) => (n - j.s) * j.arah > 15 && (n - j.s) * j.arah < 100);
  if (!simpang.length) return rawakTempat();
  const lintang = j.nilai + (Math.random() < 0.5 ? 1 : -1) * rawak(18, 60);
  return diJalan(j.paksi === "z" ? "x" : "z", simpang[Math.floor(Math.random() * simpang.length)], lintang);
}

function pindah(
  v: NPCTrafficVehicle,
  lain: readonly Titik[],
  sesuai: (q: Titik) => boolean,
  cari: () => Tempat = rawakTempat,
): Titik | null {
  for (let i = 0; i < 60; i++) {
    const t = cari();
    if (Math.max(Math.abs(t.position.x), Math.abs(t.position.z)) > HAD_JALAN + 5) continue;
    if (!sesuai(t.position) || lain.some((q) => jarak(q, t.position) < 2 * FOLLOW_GAP)) continue;
    queueTrafficMove({
      ...t,
      id: v.id,
      heading: t.roadAxis === "z" ? (t.direction === 1 ? 0 : Math.PI) : (t.direction * Math.PI) / 2,
      speed: 3 + Math.random() * 3,
    });
    return t.position;
  }
  return null;
}

/** Sebelum kiraan mula: kereta boleh diletakkan di mana-mana kecuali betul-betul di hadapan motor. */
export function susunTrafik(id: IdCabaran, p: Pemain): void {
  terakhir = Number.NEGATIVE_INFINITY;
  const senarai = liveTraffic();
  const tempat: Titik[] = [];
  for (const v of senarai) {
    const q =
      id === "puncak"
        ? pindah(
            v,
            tempat,
            (t) => jarak(p, t) > 24 && hadapan(p, t) > 0,
            () => tempatSesak(p, 26 + tempat.length * 7),
          )
        : id === "lorong"
          ? pindah(v, tempat, (t) => !dalamLorong(t))
          : jarak(p, v.position) < 30
            ? pindah(v, tempat, (t) => jarak(p, t) > 60)
            : null;
    tempat.push(q ?? v.position);
  }
}

/** Setiap bingkai semasa cabaran; paling banyak satu kereta dipindahkan setiap suku saat. */
export function langkahTrafik(id: IdCabaran, p: Pemain, kini: number): void {
  if (id === "hujan" || kini - terakhir < SELANG_MS) return;
  terakhir = kini;
  const senarai = liveTraffic();
  const tempat = senarai.map((v) => v.position);
  if (id === "lorong") {
    const masuk = senarai.find(
      (v) => dalamLorong(v.position) && (jarak(p, v.position) > 45 || hadapan(p, v.position) < 0),
    );
    if (masuk) pindah(masuk, tempat, (t) => !dalamLorong(t));
    return;
  }
  // Kereta yang sudah dilepasi muncul semula di hadapan: cukup jauh di jalan yang sama, atau di sebalik bangunan.
  const lepas = senarai.find((v) => jarak(p, v.position) > 140 || hadapan(p, v.position) < -22);
  if (lepas)
    pindah(
      lepas,
      tempat,
      (t) => hadapan(p, t) > 10 && (jarak(p, t) > 80 || !terdedah(p, t)),
      () => tempatSesak(p, 82),
    );
}
