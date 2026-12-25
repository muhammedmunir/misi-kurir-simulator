import { CAR_MODELS, carModelFor, carModelPath, trafficCarSize } from "@/components/3d/car-models";

import { ROAD_LINES, WORLD_RING } from "@/components/3d/road-tiles";
import { type KenderaanBerhenti, halanganParkir, mulaPusing, sedangMemintas } from "./elak-parkir";

const NPC_COLORS = ["#3b82f6", "#ef4444", "#22c55e", "#eab308", "#8b5cf6", "#06b6d4", "#f97316"];

/** Jarak lorong dari garis tengah jalan (jalan 12 lebar). */
export const LANE_OFFSET = 3;

/** Jarak garis berhenti dari pusat simpang (m). */
export const STOP_LINE = 8;
/** Masa menunggu di garis berhenti (s). */
export const STOP_SECONDS = 1.5;
/** Jarak minimum pusat-ke-pusat ke kereta atau pemain di hadapan (m); kereta 4–4.8 m (Pelan 025). */
export const FOLLOW_GAP = 7;
/** Had pecutan (m/s²). */
export const ACCEL = 4;
/** Had brek (m/s²). */
export const BRAKE = 9;

export interface NPCTrafficVehicle {
  id: string;
  position: { x: number; z: number };
  heading: number;
  speed: number;
  color: string;
  roadAxis: "x" | "z";
  roadValue: number;
  direction: 1 | -1;
  /** Laju jelajah asal; diisi pada kemas kini pertama daripada speed. */
  cruise?: number;
  /** Baki masa menunggu di garis berhenti (s). */
  waitLeft?: number;
  /** Pusat simpang terakhir kereta berhenti; elak berhenti dua kali di simpang sama. */
  lastStop?: number | null;
  turn?: number;
  /** Tempat pusingan U yang sedang dibuat bermula. */
  pusing?: number;
  blocked?: number;
  /** Anjakan sisi (m, + ke tepi jalan) dan cerunnya semasa mengelak kenderaan yang diparkir. */
  sisi?: number;
  serong?: number;
  /** Baki masa berhenti selepas dilanggar pemain (s); lampu kecemasan berkelip. */
  langgar?: number;
}

export function generateNPCTraffic(count: number, rng: () => number = Math.random): NPCTrafficVehicle[] {
  const vehicles: NPCTrafficVehicle[] = [];

  for (let i = 0; i < count; i++) {
    const r = rng;
    const roadIdx = Math.floor(r() * ROAD_LINES.length);
    const roadValue = ROAD_LINES[roadIdx];
    const isZAxis = r() > 0.5;
    const direction = (r() > 0.5 ? 1 : -1) as 1 | -1;

    vehicles.push({
      id: `npc-${i}`,
      position: {
        // Pandu di sebelah kiri jalan (Malaysia): lorong LANE_OFFSET dari garis tengah.
        x: isZAxis ? roadValue + LANE_OFFSET * direction : (r() - 0.5) * 2 * WORLD_RING,
        z: isZAxis ? (r() - 0.5) * 2 * WORLD_RING : roadValue - LANE_OFFSET * direction,
      },
      heading: isZAxis ? (direction === 1 ? 0 : Math.PI) : direction === 1 ? Math.PI / 2 : -Math.PI / 2,
      speed: 2 + r() * 4,
      color: NPC_COLORS[Math.floor(r() * NPC_COLORS.length)],
      roadAxis: isZAxis ? "z" : "x",
      roadValue,
      direction,
    });
  }

  return vehicles;
}

/** Simpan kedudukan mengikut paksi jalan (z untuk roadAxis "z", x sebaliknya). */
export function redSignal(axis: "x" | "z", time: number) {
  return time % 12 < 6 === (axis === "x");
}
function axisPos(v: NPCTrafficVehicle): number {
  return v.roadAxis === "z" ? v.position.z : v.position.x;
}

/** Set kedudukan mengikut paksi jalan. */
function setAxisPos(v: NPCTrafficVehicle, value: number): void {
  if (v.roadAxis === "z") v.position.z = value;
  else v.position.x = value;
}

/** Jarak bebas (m) ke pemain atau pejalan kaki di hadapan; `pemain` benar apabila pemain menghalang rapat. */
export function jarakKeOrang(
  v: NPCTrafficVehicle,
  ctx?: {
    player?: { x: number; z: number };
    pedestrians?: readonly { x: number; z: number; fade?: number }[];
    kenderaan?: KenderaanBerhenti;
  },
): { bebas: number; pemain: boolean } {
  const dir = v.direction;
  const s = axisPos(v);
  let bebas = Number.POSITIVE_INFINITY;
  let pemain = false;
  const player = ctx?.player;
  if (player) {
    const sisi = dir * (v.sisi ?? 0);
    const lateral =
      v.roadAxis === "z" ? Math.abs(player.x - v.position.x - sisi) : Math.abs(player.z - v.position.z + sisi);
    const ahead = v.roadAxis === "z" ? dir * (player.z - s) : dir * (player.x - s);
    if (lateral < 2 && ahead >= 0 && ahead <= 25 && !sedangMemintas(v, ctx?.kenderaan)) {
      pemain = ahead <= FOLLOW_GAP + 0.1;
      bebas = ahead - FOLLOW_GAP;
    }
  }
  // Pelan 054a: pejalan kaki di atas jalan di hadapan kereta memberi laluan —
  // kereta berhenti 3.6 m sebelum orang itu, melalui pengiraan jarak bebas yang sama.
  // "Di atas jalan" diukur dari garis tengah jalan kereta (roadValue), bukan
  // dari lorong kereta: orang di kaki lima (≥ 4.8 m) tidak menghalang.
  for (const ped of ctx?.pedestrians ?? []) {
    if ((ped.fade ?? 1) <= 0) continue;
    const fromRoadCentre = v.roadAxis === "z" ? Math.abs(ped.x - v.roadValue) : Math.abs(ped.z - v.roadValue);
    if (fromRoadCentre >= 4.8) continue;
    const ahead = v.roadAxis === "z" ? dir * (ped.z - s) : dir * (ped.x - s);
    if (ahead >= 1.2) bebas = Math.min(bebas, ahead - 3.6);
  }
  const h = ctx?.kenderaan?.bergerak ? null : halanganParkir(v, ctx?.kenderaan);
  if (h && h.sasar === null && h.depan > 0) bebas = Math.min(bebas, h.depan - h.sentuh);
  return { bebas, pemain };
}

const diGarisan = (v: NPCTrafficVehicle) =>
  v.lastStop != null && Math.abs(axisPos(v) + v.direction * STOP_LINE - v.lastStop) < 0.01;

/** Kereta dari jalan bersilang masih di dalam simpang, atau bertolak pada saat yang sama dan berada lebih awal dalam senarai. */
function simpangSibuk(
  v: NPCTrafficVehicle,
  vehicles: readonly NPCTrafficVehicle[],
  delta: number,
  parked?: ReadonlySet<string>,
): boolean {
  let sebelum = true;
  for (const o of vehicles) {
    if (o.id === v.id) sebelum = false;
    if (o.roadAxis === v.roadAxis || o.roadValue !== v.lastStop || o.turn !== undefined || parked?.has(o.id)) continue;
    const lalu = o.direction * (axisPos(o) - v.roadValue);
    if (lalu > 0.01 - STOP_LINE && lalu < STOP_LINE - 1.5) return true;
    const tunggu = o.waitLeft ?? 0;
    if (sebelum && diGarisan(o) && o.lastStop === v.roadValue && tunggu > 0 && tunggu <= delta) return true;
  }
  return false;
}

/**
 * Majukan trafik NPC: berhenti di garis simpang, mengekori kereta di hadapan,
 * berhenti untuk pemain dalam lorong, dan laju berubah beransur.
 * `ctx?.player` (opsi) ialah kedudukan pemain dunia untuk berhenti.
 * `ctx?.parked` (opsi, Pelan 041c) ialah set id kereta yang diparkir: kereta
 * itu tidak bergerak dan tidak menghalang (dipakai `clearLane()` ujian).
 */
export function updateNPCTraffic(
  vehicles: NPCTrafficVehicle[],
  delta: number,
  ctx?: {
    player?: { x: number; z: number };
    parked?: ReadonlySet<string>;
    signalTime?: number;
    pedestrians?: readonly { x: number; z: number; fade?: number }[];
    kenderaan?: KenderaanBerhenti;
  },
): NPCTrafficVehicle[] {
  return vehicles.map((src) => {
    const v: NPCTrafficVehicle = { ...src, position: { ...src.position } };
    if (ctx?.parked?.has(v.id)) return v;
    const cruise = v.cruise ?? v.speed;
    v.cruise = cruise;
    v.waitLeft = Math.max(0, (v.waitLeft ?? 0) - delta);
    const dir = v.direction;
    const s = axisPos(v);

    // Jarak bebas (m) ke halangan terdekat: kereta di hadapan, pemain, atau garis berhenti.
    let free = Number.POSITIVE_INFINITY;
    let stopCenter: number | null = null;

    for (const o of vehicles) {
      if (o.id === v.id || ctx?.parked?.has(o.id)) continue;
      if (o.roadAxis !== v.roadAxis || o.roadValue !== v.roadValue || o.direction !== dir) continue;
      const ahead = dir * (axisPos(o) - s);
      if (ahead > 0) free = Math.min(free, ahead - FOLLOW_GAP);
    }

    const orang = jarakKeOrang(v, ctx);
    v.blocked = orang.pemain && v.speed < 0.2 ? (src.blocked ?? 0) + delta : 0;
    free = Math.min(free, orang.bebas);

    // Garis simpang hadapan (pusat = gandaan 40 dalam julat -120…120).
    // Skip simpang yang kereta sudah berhenti di situ (lastStop) supaya
    // ia tidak berhenti dua kali di simpang yang sama.
    let center = dir * Math.ceil((dir * s + 1e-9) / 40) * 40;
    if (dir * (center - STOP_LINE * dir - s) < 0) center += 40 * dir;
    if (center === v.lastStop) center += 40 * dir;
    if (center >= -120 && center <= 120) {
      const line = center - STOP_LINE * dir;
      const dist = dir * (line - s);
      if (dist <= 0) {
        stopCenter = center;
        free = 0;
      } else {
        free = Math.min(free, dist);
      }
    }

    // Lampu di dua paksi utama berkongsi jam dengan kanta isyarat.
    if (
      ctx?.signalTime !== undefined &&
      v.lastStop != null &&
      Math.abs(s + dir * STOP_LINE - v.lastStop) < 0.01 &&
      (v.roadValue === 0) !== (v.lastStop === 0) &&
      redSignal(v.roadAxis, ctx.signalTime)
    )
      v.waitLeft = Math.max(0.1, v.waitLeft);
    // Beri laluan sebelum bertolak, supaya dua kereta tidak bertembung di tengah simpang.
    if (v.waitLeft === 0 && (src.waitLeft ?? 0) > 0 && diGarisan(v) && simpangSibuk(v, vehicles, delta, ctx?.parked))
      v.waitLeft = 0.1;
    // Laju sasaran: 0 semasa menunggu; selain itu cruise dihadkan model brek.
    let target: number;
    if (v.waitLeft > 0) target = 0;
    else if (free <= 0) target = 0;
    else target = Math.min(cruise, Math.sqrt(2 * BRAKE * free));

    // Pecutan <= 4 m/s², brek <= 9 m/s² (tiada lompatan laju).
    let speed = v.speed;
    if (target < speed) speed = Math.max(target, speed - BRAKE * delta);
    else speed = Math.min(target, speed + ACCEL * delta);

    // Langkah kedudukan: displacement dihadkan kepada jarak bebas supaya kereta
    // tidak merempuh halangan; laju terus turun mengikut brek. Semasa menunggu di
    // garis berhenti, kereta pegang brek (tidak bergerak).
    //
    // Anjakan tidak pernah negatif (Pelan 041b A): bila halangan sudah lebih dekat
    // daripada FOLLOW_GAP (pemain melawan arus, kereta hadapan perlahan), `free`
    // menjadi negatif dan kereta berhenti pada tempatnya — ia tidak mengundur.
    // Kereta yang sudah melepasi garis berhenti tidak dipaparkan semula ke garis
    // (itu lonjakan ke belakang); ia terus bergerak keluar dari simpang.
    let displacement = speed * delta;
    if (v.waitLeft > 0) displacement = 0;
    else if (free < Number.POSITIVE_INFINITY) displacement = Math.max(0, Math.min(displacement, free));
    let s2 = s + displacement * dir;

    // Berpatah balik di simpang lingkar, bukan muncul di hujung bertentangan.
    const entry = mulaPusing(v, ctx?.kenderaan);
    if (v.turn !== undefined || dir * s2 >= entry) {
      const arc = v.turn === undefined ? dir * s2 - entry : v.turn + displacement;
      const angle = Math.min(Math.PI, arc / LANE_OFFSET);
      s2 = dir * (entry + LANE_OFFSET * Math.sin(angle));
      const side = dir * LANE_OFFSET * Math.cos(angle);
      if (v.roadAxis === "z") v.position.x = v.roadValue + side;
      else v.position.z = v.roadValue - side;
      v.heading = (v.roadAxis === "z" ? 0 : Math.PI / 2) + (dir === 1 ? 0 : Math.PI) - angle;
      v.turn = arc;
      v.pusing = entry;
      if (angle === Math.PI) {
        v.direction = dir === 1 ? -1 : 1;
        v.turn = undefined;
        v.lastStop = null;
      }
    }
    setAxisPos(v, Math.max(-WORLD_RING, Math.min(WORLD_RING, s2)));
    v.speed = speed;
    if (stopCenter !== null) {
      v.waitLeft = STOP_SECONDS;
      v.lastStop = stopCenter;
    }
    return v;
  });
}

// -- Kedudukan semasa trafik untuk collision pemain --

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

let live: readonly NPCTrafficVehicle[] = [];

/**
 * Id kereta yang diparkir (Pelan 041c): `NPCTraffic` tidak menggerakannya dan
 * ia dikecualikan daripada halangan. Diisi oleh `clearLane()` ujian supaya
 * kereta yang dipindah ke jalan lain benar-benar berhenti di sana.
 */
const parkedIds = new Set<string>();

// clearLane boleh tiba sebelum Suspense selesai memuat model trafik.
// Terapkan pada senarai pemilik sebelum gerakan berikutnya, termasuk bingkai pertama.
let pendingClear = false;
function parkOffRoute(vehicles: readonly NPCTrafficVehicle[]): NPCTrafficVehicle[] {
  return vehicles.map((v) => {
    parkedIds.add(v.id);
    return {
      ...v,
      position: { x: v.position.x, z: 120 - LANE_OFFSET * v.direction },
      roadAxis: "x",
      roadValue: 120,
      heading: (v.direction * Math.PI) / 2,
      speed: 0,
      cruise: 0,
      waitLeft: 0,
      lastStop: null,
    };
  });
}
export function requestLaneClear() {
  pendingClear = true;
  live = parkOffRoute(live);
}
export function applyLaneClear(vehicles: NPCTrafficVehicle[]) {
  if (!pendingClear || !vehicles.length) return vehicles;
  pendingClear = false;
  return parkOffRoute(vehicles);
}

/** Dipanggil oleh `NPCTraffic` setiap frame selepas kenderaan bergerak. */
export function setLiveTraffic(vehicles: readonly NPCTrafficVehicle[]): void {
  live = vehicles;
}

/** Set id kereta yang diparkir (dibaca `NPCTraffic` setiap frame). */
export function parkedTrafficIds(): ReadonlySet<string> {
  return parkedIds;
}

/** Tandai kereta sebagai parkir: tidak bergerak, bukan halangan (Pelan 041c). */
export function parkTraffic(ids: Iterable<string>): void {
  for (const id of ids) parkedIds.add(id);
}

/** Masa kereta berhenti selepas dilanggar pemain (s). */
const MASA_LANGGAR = 4;
const dilanggar = new Set<string>();

/** Kereta paling dekat dengan titik ini telah dilanggar: `NPCTraffic` menghentikannya pada bingkai berikutnya. */
export function berhentiSelepasLanggar(titik: { x: number; z: number }): void {
  let dekat: NPCTrafficVehicle | undefined;
  let jarak = 8;
  for (const v of live) {
    const d = Math.hypot(v.position.x - titik.x, v.position.z - titik.z);
    if (d < jarak && !parkedIds.has(v.id)) {
      jarak = d;
      dekat = v;
    }
  }
  if (dekat) dilanggar.add(dekat.id);
}

/** Kira baki masa berhenti; dipanggil sekali setiap bingkai. Pulangkan kereta yang baru dilanggar. */
export function kemasLanggar(vehicles: readonly NPCTrafficVehicle[], delta: number): NPCTrafficVehicle[] {
  const baharu: NPCTrafficVehicle[] = [];
  for (const v of vehicles) {
    if (dilanggar.has(v.id)) {
      v.langgar = MASA_LANGGAR;
      baharu.push(v);
    } else if (v.langgar) v.langgar = Math.max(0, v.langgar - delta);
    if (v.langgar) v.waitLeft = Math.max(v.waitLeft ?? 0, v.langgar);
  }
  dilanggar.clear();
  return baharu;
}

/** Lampu kecemasan menyala pada saat ini. */
export const kelipKecemasan = (v: NPCTrafficVehicle): boolean => !!v.langgar && v.langgar % 0.7 > 0.35;

/**
 * Kosongkan senarai trafik yang hidup. Dipakai oleh laluan ujian yang perlu
 * mengukur laju tanpa kereta NPC melanggar (Pelan 041 G3); `NPCTraffic`
 * mengisinya semula pada frame berikutnya.
 */
export function clearLiveTraffic(): void {
  live = [];
}

/**
 * Arahan pindahkan/spawn kereta NPC (dev, Pelan 041c). `NPCTraffic` memakannya
 * pada frame berikutnya kerana senarai kenderaan dimiliki komponen itu; menulis
 * `live` terus hilang pada frame seterusnya.
 */
export interface TrafficMove {
  id: string;
  position: { x: number; z: number };
  heading: number;
  roadAxis: "x" | "z";
  roadValue: number;
  direction: 1 | -1;
  /** Laju awal kereta selepas dipindah (m/s). */
  speed: number;
  /** true = kereta ujian baharu (id `npc-ujian-*`) yang perlu ditambah. */
  spawn?: boolean;
}

const moves: TrafficMove[] = [];

/** Letak arahan pindah dalam barisan (dev API: clearLane, besideTraffic, spawnTraffic). */
export function queueTrafficMove(move: TrafficMove): void {
  moves.push(move);
}

const LAPANG = 30;
const UNDUR = 75;
/**
 * Trafik terus berjalan di belakang menu, jadi permainan boleh bermula dengan van betul-betul di antara kamera dengan
 * kurier. Kereta di sekitarnya diundurkan pada lorong yang sama sebelum bingkai pertama permainan.
 */
export function lapangkanSekitar(p: { x: number; z: number }): void {
  const tempat = live.map((v) => ({ v, s: axisPos(v) }));
  for (const t of tempat) {
    const { v } = t;
    if (parkedIds.has(v.id) || Math.hypot(v.position.x - p.x, v.position.z - p.z) > LAPANG) continue;
    const had = WORLD_RING - 20;
    const jarak = (s: number) => Math.abs(s - (v.roadAxis === "z" ? p.z : p.x));
    const berlanggar = (s: number) =>
      tempat.some(
        (o) =>
          o !== t &&
          o.v.roadAxis === v.roadAxis &&
          o.v.roadValue === v.roadValue &&
          o.v.direction === v.direction &&
          Math.abs(o.s - s) < 2 * FOLLOW_GAP,
      );
    let s = t.s - v.direction * UNDUR;
    while (Math.abs(s) <= had && berlanggar(s)) s -= v.direction * 5;
    // Di hujung jalan, kereta diletakkan di hadapan dan bergerak menjauh.
    if (Math.abs(s) > had) for (s = t.s + v.direction * UNDUR; berlanggar(s); ) s += v.direction * 5;
    if (Math.abs(s) > had || jarak(s) < LAPANG) continue;
    t.s = s;
    queueTrafficMove({
      id: v.id,
      position:
        v.roadAxis === "z"
          ? { x: v.roadValue + LANE_OFFSET * v.direction, z: s }
          : { x: s, z: v.roadValue - LANE_OFFSET * v.direction },
      heading: v.roadAxis === "z" ? (v.direction === 1 ? 0 : Math.PI) : (v.direction * Math.PI) / 2,
      roadAxis: v.roadAxis,
      roadValue: v.roadValue,
      direction: v.direction,
      speed: v.cruise ?? v.speed,
    });
  }
}

/** Ambil dan kosongkan barisan arahan pindah (dipanggil `NPCTraffic` setiap frame). */
export function drainTrafficMoves(): TrafficMove[] {
  return moves.splice(0);
}

/**
 * Salinan senarai trafik yang hidup (untuk ujian yang perlu memindahkan kereta
 * NPC keluar dari lorong pemain tanpa menunggu penjanaan rawak berikutnya).
 */
export function liveTraffic(): NPCTrafficVehicle[] {
  return live.map((v) => ({ ...v, position: { ...v.position } }));
}

/** Kotak badan kenderaan pada satah XZ; trafik sentiasa sejajar paksi. */
export function liveTrafficRects(): Rect[] {
  const rects: Rect[] = [];
  live.forEach((v, i) => {
    if (parkedIds.has(v.id)) return;
    const { w, d } = trafficCarSize(carModelPath(CAR_MODELS[carModelFor(i)]));
    const halfX = (v.roadAxis === "z" ? w : d) / 2;
    const halfZ = (v.roadAxis === "z" ? d : w) / 2;
    rects.push({
      minX: v.position.x - halfX,
      maxX: v.position.x + halfX,
      minZ: v.position.z - halfZ,
      maxZ: v.position.z + halfZ,
    });
  });
  return rects;
}
