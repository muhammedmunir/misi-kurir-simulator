/**
 * Pejalan kaki — logik tulen (Pelan 054a A). Tiada React/three, tiada Math.random:
 * semua rawak datang daripada `rng` dalam hujah.
 *
 * Setiap orang berjalan di garisan kaki lima 5.2 m dari garis tengah jalan
 * (kaki lima 4.8–6.0 m). Keadaan disimpan dalam objek `Pedestrian` sebagai
 * (arah, jarak sepanjang jalan, garis lorong, anjakan sisi); `x` dan `z` dikira
 * semula daripadanya. Di bucu blok orang membelok mengikut blok, atau melintas
 * jalan terus ke hadapan selepas menunggu ruang kosong antara kereta.
 */
import { ROAD_LINES, WORLD_RING, streetLamps } from "@/components/3d/road-tiles";
import type { NPCTrafficVehicle } from "@/lib/npc-traffic";
import { JATUH } from "./hentaman";

type PedestrianState = "jalan" | "menunggu" | "melintas" | "berdiri" | "mengelak" | "jatuh";

/** Arah perjalanan: 0 = +x, 1 = +z, 2 = -x, 3 = -z. */
type WalkDirection = 0 | 1 | 2 | 3;

export type Pedestrian = {
  id: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
  fade: number;
  look: number;
  state: PedestrianState;
  direction: WalkDirection;
  /** Jarak sepanjang jalan dalam paksi pergerakan (m). */
  along: number;
  /** Koordinat sisi tetap garisan lorong dalam koordinat dunia (m). */
  lane: number;
  /** Anjakan sisi dari garisan lorong; positif = ke arah jalan, negatif = ke arah bangunan (m). */
  side: number;
  /** Kelajuan jelajah (m/s). */
  cruise: number;
  /** Sasaran `along` semasa: bucu hadapan atau hujung lintasan. */
  goal: number;
  crossing: boolean;
  /** Baki masa berhenti seketika (s). */
  restLeft: number;
  /** Sedang pudar keluar kerana bilangan, jarak pemain atau zon elak. */
  leaving: boolean;
  /** Masa sehingga berhenti seketika yang berikutnya (s). */
  nextRest: number;
  seated?: boolean;
  talking?: number;
  face?: number;
  phase?: number;
  /** Masa (s) sejak kenderaan pemain disedari menghala ke arahnya. */
  sedar?: number;
  /** Dilanggar kenderaan pemain: masa berlalu (s), kelajuan hentaman (km/j) dan halaju terdorong. */
  jatuh?: { t: number; kmj: number; vx: number; vz: number };
};

export interface PedestrianContext {
  /** `badan` ialah kotak kenderaan yang dipandu; tanpanya sentuhan tidak dikira. */
  player: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    onFoot: boolean;
    badan?: { length: number; width: number; heading: number };
  };
  parked?: readonly { x: number; z: number; r: number }[];
  cars: readonly NPCTrafficVehicle[];
  avoid?: { x: number; z: number; r: number } | null;
  count?: number;
  rng: () => number;
}

export const MAX_PEDESTRIANS = 24;
/** 2 model × 3 warna baju. */
export const LOOK_COUNT = 6;

/** Semua garis tengah jalan termasuk gelung luar bandar. */
const ROAD_LINES_ALL: readonly number[] = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];
/** Garis jalan kaki dari garis tengah jalan (kaki lima 4.8–6.0 m, bangunan 5.8 m). */
const WALK_LINE = 5.2;
const DIR_X = [1, 0, -1, 0] as const;
const DIR_Z = [0, 1, 0, -1] as const;

const FADE_SECONDS = 0.4;
const CRUISE_BASE = 1.25 * 0.85;
const CRUISE_RANGE = 1.25 * 0.3;
const FIRST_REST_MIN = 10;
const FIRST_REST_RANGE = 60;
const REST_EVERY_MIN = 25;
const REST_EVERY_RANGE = 70;
const REST_SECONDS_MIN = 3;
const REST_SECONDS_RANGE = 6;
const REST_OFFSET = -0.45;
const REST_MIN_FROM_ROAD = 9;
const MAX_STEP_DT = 0.1;
const CORNER_CLEARANCE = 6;
const SPAWN_ALONG_RANGE = 154;
const SPAWN_RADIUS = { min: 6, max: 75 } as const;
const RESPAWN_RADIUS = { min: 35, max: 72 } as const;
const SPAWN_CLEARANCE = 1.5;
const SPAWN_AVOID_MARGIN = 3;
const SPAWN_ATTEMPTS = 200;
const TRANSIT_LIMIT = WORLD_RING - 1;
const CROSS_PROBABILITY = 0.4;
const CROSS_GAP_BEHIND = 3.6;
const CROSS_GAP_AHEAD = 14;
const ROAD_HALF_FOR_GAP = 6.5;
const MAX_SIDE_OFFSET = 0.7;
const OBSTACLE_CLEARANCE = 0.45;
const FOLLOW_GAP = 0.95;
const FOLLOW_AHEAD_FRACTION = 0.35;
const SIDE_RATE = 1;
/** Laju orang biasa melompat atau berundur ke tepi (m/s). */
const DODGE_SIDE_RATE = 3.1;
const DODGE_SPEED = 3.1;
/** Kenderaan disedari dalam jarak ini (m), selewat-lewatnya; tindak balas mengambil 0.35–0.65 s selepas itu. */
const DODGE_RANGE = 17;
/** Dari belakang ia hanya didengar apabila sudah dekat (m): memecut di kaki lima memang akan melanggar orang. */
const HEAR_RANGE = 9.5;
/** Kenderaan yang bakal lalu dekat sudah diperhatikan sebelum laluannya bertembung (m). */
const NOTICE_SIDE = 2.4;
const REACT_MIN = 0.35;
const REACT_RANGE = 0.3;
/** Separuh lebar bahu (m), dan laju terendah (km/j) yang menjatuhkan orang. */
const BODY_RADIUS = 0.22;
const KNOCK_KMH = 9;
/** Selepas bangun, orang itu berdiri menghadap pemain dan memarahinya. */
export const MARAH_SECONDS = 2.8;
const DODGE_BACK = 2;
const DODGE_AHEAD_FACTOR = 1.3;
const DODGE_SIDE_LIMIT = 1.3;
const DODGE_PARALLEL_MIN = 0.5;
const DODGE_PARALLEL_SPEED = 0.4;
const DODGE_LANE_SHIFT = 1.35;
const DODGE_AWAY_RANGE = 1.25;
const WALK_SPEED_FOR_SIDE = 1.5;
const FAR_FROM_PLAYER = 80;
/** Orang yang terdorong ke arah bangunan berhenti sebelum dindingnya. */
const SIDE_FALL_MIN = -0.35;

function laneOffset(direction: WalkDirection): number {
  return direction === 0 || direction === 3 ? WALK_LINE : -WALK_LINE;
}

/** Tanda anjakan sisi yang membawa ke arah jalan dari garisan lorong. */
function towardRoadSign(direction: WalkDirection): number {
  return direction === 0 || direction === 3 ? -1 : 1;
}

/** Tanda arah positif paksi jalan bagi arah ini. */
function axisSign(direction: WalkDirection): number {
  return direction < 2 ? 1 : -1;
}

function isAlongX(direction: WalkDirection): boolean {
  return direction % 2 === 0;
}

// Lampu berada 0.2 m di luar garis berjalan. Lengkungkan laluan di
// pangkal tiang, termasuk semasa kemunculan dan ketika berhenti rehat.
const lampsByLane = [new Map<number, number[]>(), new Map<number, number[]>()];
for (const lamp of streetLamps()) {
  const alongX = lamp.rotY === 0;
  const key = Math.round(alongX ? lamp.z : lamp.x);
  const lanes = lampsByLane[alongX ? 0 : 1];
  const row = lanes.get(key) ?? [];
  row.push(alongX ? lamp.x : lamp.z);
  lanes.set(key, row);
}

function placeAlong(p: Pedestrian): void {
  let side = p.side;
  const row = lampsByLane[p.direction % 2].get(Math.round(p.lane));
  if (row)
    for (const along of row) {
      const distance = Math.abs(p.along - along);
      if (distance < 2) side = Math.max(side, 0.4 - Math.max(0, distance - 0.6) * 0.65);
    }
  const lateral = p.lane + towardRoadSign(p.direction) * side;
  if (isAlongX(p.direction)) {
    p.x = p.along;
    p.z = lateral;
  } else {
    p.z = p.along;
    p.x = lateral;
  }
}

function distanceToRoadLines(value: number): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (const line of ROAD_LINES_ALL) nearest = Math.min(nearest, Math.abs(value - line));
  return nearest;
}

/** Bucu lorong hadapan seterusnya: tempat keputusan belok atau melintas dibuat. */
function nextCorner(direction: WalkDirection, from: number): number {
  const sign = axisSign(direction);
  let best = Number.POSITIVE_INFINITY;
  for (const line of ROAD_LINES_ALL) {
    const corner = line - sign * WALK_LINE;
    const ahead = sign * (corner - from);
    if (ahead > 1e-6 && ahead < best && Math.abs(corner) < WORLD_RING) best = ahead;
  }
  return from + sign * best;
}

function makePedestrian(
  id: string,
  look: number,
  direction: WalkDirection,
  lane: number,
  along: number,
  rng: () => number,
): Pedestrian {
  const person: Pedestrian = {
    id,
    look,
    x: 0,
    z: 0,
    heading: Math.atan2(DIR_X[direction], DIR_Z[direction]),
    speed: 0,
    fade: 0,
    state: "jalan",
    direction,
    along,
    lane,
    side: 0,
    cruise: CRUISE_BASE + rng() * CRUISE_RANGE,
    goal: nextCorner(direction, along),
    crossing: false,
    restLeft: 0,
    leaving: false,
    nextRest: FIRST_REST_MIN + rng() * FIRST_REST_RANGE,
  };
  person.phase = (person.nextRest * 0.618034) % 1;
  person.seated = false;
  person.talking = 0;
  placeAlong(person);
  return person;
}

/** Garisan lorong yang masih di dalam lingkar bandar bagi arah ini. */
function lanesFor(direction: WalkDirection): number[] {
  const offset = laneOffset(direction);
  return ROAD_LINES_ALL.map((line) => line + offset).filter((lane) => Math.abs(lane) < WORLD_RING);
}

/**
 * Cubaan rawak terhad, kemudian imbasan tetap. Gelung tanpa had akan membekukan
 * permainan apabila `rng` berulang atau tiada tempat kosong; `null` = tiada tempat.
 */
function spawnPedestrian(
  id: string,
  look: number,
  center: { x: number; z: number },
  rng: () => number,
  radius: { min: number; max: number },
  others: readonly Pedestrian[],
  avoid?: { x: number; z: number; r: number } | null,
): Pedestrian | null {
  const fits = (candidate: Pedestrian) => {
    const distance = Math.hypot(candidate.x - center.x, candidate.z - center.z);
    if (distance < radius.min || distance > radius.max) return false;
    if (others.some((other) => Math.hypot(other.x - candidate.x, other.z - candidate.z) < SPAWN_CLEARANCE))
      return false;
    return !avoid || Math.hypot(candidate.x - avoid.x, candidate.z - avoid.z) >= avoid.r + SPAWN_AVOID_MARGIN;
  };
  for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt++) {
    const direction = Math.floor(rng() * 4) as WalkDirection;
    const lanes = lanesFor(direction);
    const lane = lanes[Math.floor(rng() * lanes.length)];
    const along = (rng() * 2 - 1) * SPAWN_ALONG_RANGE;
    if (distanceToRoadLines(along) < CORNER_CLEARANCE) continue;
    const candidate = makePedestrian(id, look, direction, lane, along, rng);
    if (fits(candidate)) return candidate;
  }
  for (const direction of [0, 1, 2, 3] as const) {
    for (const lane of lanesFor(direction)) {
      for (let along = -SPAWN_ALONG_RANGE; along <= SPAWN_ALONG_RANGE; along += 2) {
        if (distanceToRoadLines(along) < CORNER_CLEARANCE) continue;
        const candidate = makePedestrian(id, look, direction, lane, along, rng);
        if (fits(candidate)) return candidate;
      }
    }
  }
  return null;
}

export function pedestrianCount(minutesOfDay: number, raining: boolean): number {
  const hour = minutesOfDay / 60;
  const base = hour < 5 ? 3 : hour < 7 ? 12 : hour < 20 ? 24 : hour < 22 ? 14 : 6;
  const peak = hour >= 7 && hour < 9 ? 22 : base;
  return raining ? Math.floor(peak / 2) : peak;
}

export function createPedestrians(count: number, around: { x: number; z: number }, rng: () => number): Pedestrian[] {
  const made: Pedestrian[] = [];
  for (let i = 0; i < count; i++) {
    const person = spawnPedestrian(`orang-${i}`, i % LOOK_COUNT, around, rng, SPAWN_RADIUS, made);
    if (!person) break;
    person.fade = 1;
    made.push(person);
  }
  return made;
}

/** Bahu orang ini bertindih dengan kotak kenderaan. */
function touches(
  badan: { length: number; width: number; heading: number },
  at: { x: number; z: number },
  p: { x: number; z: number },
): boolean {
  const sin = Math.sin(badan.heading);
  const cos = Math.cos(badan.heading);
  const dx = p.x - at.x;
  const dz = p.z - at.z;
  return (
    Math.abs(dx * sin + dz * cos) < badan.length / 2 + BODY_RADIUS &&
    Math.abs(dx * cos - dz * sin) < badan.width / 2 + BODY_RADIUS
  );
}

/** Orang yang dilanggar: terdorong, terbaring, bangun, memarahi pemain, kemudian menyambung perjalanan. */
function stepFallen(p: Pedestrian, dt: number, player: { x: number; z: number }): void {
  const j = { ...(p.jatuh as NonNullable<Pedestrian["jatuh"]>) };
  j.t += dt;
  const dorong = Math.max(0, 1 - j.t / 0.7);
  if (dorong > 0) {
    const [vAlong, vSide] = isAlongX(p.direction) ? [j.vx, j.vz] : [j.vz, j.vx];
    const sign = axisSign(p.direction);
    const next = p.along + vAlong * dorong * dt;
    // Tidak melepasi bucu: laluan orang itu bersambung dari tempat ia bangun.
    p.along = sign * (p.goal - next) > 0.02 ? next : p.along;
    p.side = Math.max(SIDE_FALL_MIN, p.side + towardRoadSign(p.direction) * vSide * dorong * dt);
  }
  placeAlong(p);
  p.speed = 0;
  p.state = "jatuh";
  if (j.t >= JATUH.tamat) p.heading = Math.atan2(player.x - p.x, player.z - p.z);
  p.jatuh = j.t < JATUH.tamat + MARAH_SECONDS ? j : undefined;
}

type Obstacle = { x: number; z: number; r: number };

/** Masa (s) yang diberi kepada pemain: tiada orang turun ke jalan di hadapan kenderaannya dalam tempoh ini. */
const GAP_PLAYER_SECONDS = 5;

/** Kenderaan pemain sedang menghampiri lintasan ini pada jalan yang akan dilintasi. */
function playerApproaching(
  direction: WalkDirection,
  lane: number,
  crossedLine: number,
  player: PedestrianContext["player"],
): boolean {
  if (player.onFoot) return false;
  const [at, across, v] = isAlongX(direction) ? [player.z, player.x, player.vz] : [player.x, player.z, player.vx];
  if (Math.abs(across - crossedLine) > ROAD_HALF_FOR_GAP || Math.abs(v) < 0.8) return false;
  const jarak = Math.sign(v) * (lane - at);
  return jarak >= -CROSS_GAP_BEHIND && jarak <= Math.abs(v) * GAP_PLAYER_SECONDS + 4;
}

/** Laluan melintang kosong jika tiada kereta pada jalan yang dilintasi antara 3.6 m selepas dan 14 m sebelum lintasan. */
function gapClearForCrossing(
  direction: WalkDirection,
  lane: number,
  crossedLine: number,
  cars: readonly NPCTrafficVehicle[],
): boolean {
  const roadAxis = isAlongX(direction) ? "z" : "x";
  for (const car of cars) {
    if (car.roadAxis !== roadAxis || car.roadValue !== crossedLine) continue;
    const carAlong = roadAxis === "z" ? car.position.z : car.position.x;
    const relative = car.direction * (lane - carAlong);
    if (relative >= -CROSS_GAP_BEHIND && relative <= CROSS_GAP_AHEAD) return false;
  }
  return true;
}

/**
 * Kemas kini semua pejalan kaki satu langkah masa. Senarai baharu dipulangkan;
 * objek dalam `list` tidak diubah.
 */
export function stepPedestrians(list: readonly Pedestrian[], rawDt: number, ctx: PedestrianContext): Pedestrian[] {
  const dt = Math.max(0, Math.min(Number.isFinite(rawDt) ? rawDt : 0, MAX_STEP_DT));
  const { player, rng } = ctx;
  const avoid = ctx.avoid ?? null;
  const now: Pedestrian[] = list.map((person) => ({ ...person }));
  const count = ctx.count ?? list.length;

  const obstacles: Obstacle[] = [...(ctx.parked ?? [])];
  const playerSpeed = Math.hypot(player.vx, player.vz);
  if (player.onFoot || playerSpeed < 0.5) {
    obstacles.push({ x: player.x, z: player.z, r: player.onFoot ? 0.35 : 1 });
  }

  for (let i = 0; i < now.length; i++) {
    const p = now[i];
    const want = i < count;
    const farAway = Math.hypot(p.x - player.x, p.z - player.z) > FAR_FROM_PLAYER;
    const inAvoid = avoid !== null && Math.hypot(p.x - avoid.x, p.z - avoid.z) < avoid.r + 0.5;

    if (farAway || inAvoid || !want) p.leaving = true;
    if (p.leaving) {
      p.fade = farAway ? 0 : Math.max(0, p.fade - dt / FADE_SECONDS);
      if (p.fade === 0) {
        if (want) {
          const others = now.filter((other) => other !== p && other.fade > 0);
          const placed = spawnPedestrian(p.id, p.look, player, rng, RESPAWN_RADIUS, others, avoid);
          if (placed) Object.assign(p, placed);
        }
        continue;
      }
    } else {
      p.fade = Math.min(1, p.fade + dt / FADE_SECONDS);
    }

    if (p.seated) continue;
    if (p.jatuh) {
      stepFallen(p, dt, player);
      continue;
    }
    const sign = axisSign(p.direction);
    const dx = DIR_X[p.direction];
    const dz = DIR_Z[p.direction];
    let side = 0;
    let sideRate = SIDE_RATE;
    let speed = p.cruise;
    let state: PedestrianState = p.crossing ? "melintas" : "jalan";

    // Berhenti seketika: 3–9 s setiap 25–95 s, sekurang-kurangnya 9 m dari simpang.
    if (p.restLeft > 0) {
      p.restLeft -= dt;
      if (p.talking) p.talking = Math.max(0, p.talking - dt);
      speed = 0;
      state = "berdiri";
      side = REST_OFFSET;
    } else if (!p.crossing) {
      p.nextRest -= dt;
      if (p.nextRest < 0 && Math.abs(p.goal - p.along) > 4 && distanceToRoadLines(p.along) > REST_MIN_FROM_ROAD) {
        p.restLeft = REST_SECONDS_MIN + rng() * REST_SECONDS_RANGE;
        p.nextRest = REST_EVERY_MIN + rng() * REST_EVERY_RANGE;
      }
    }

    // Memintas pemain yang berdiri, kenderaan diparkir atau orang yang berhenti.
    const passTargets: Obstacle[] = [...obstacles];
    for (const other of now) {
      if (other !== p && other.restLeft > 0 && other.fade > 0) {
        const gap = Math.hypot(other.x - p.x, other.z - p.z);
        if (
          !p.crossing &&
          !p.talking &&
          !other.talking &&
          other.restLeft > 2 &&
          gap > 0.95 &&
          gap < 1.55 &&
          distanceToRoadLines(p.along) > 8
        ) {
          p.restLeft = other.restLeft;
          p.talking = other.talking = other.restLeft;
          p.face = Math.atan2(other.x - p.x, other.z - p.z);
          other.face = p.face + Math.PI;
          state = "berdiri";
          speed = 0;
        }
        if (!p.talking) passTargets.push({ x: other.x, z: other.z, r: 0.1 });
      }
    }
    for (const obstacle of passTargets) {
      const ahead = (obstacle.x - p.x) * dx + (obstacle.z - p.z) * dz;
      const lateralWorld = isAlongX(p.direction) ? obstacle.z : obstacle.x;
      const obstacleSide = towardRoadSign(p.direction) * (lateralWorld - p.lane);
      const need = obstacle.r + OBSTACLE_CLEARANCE;
      if (
        ahead > -need - 0.2 &&
        ahead < need + 2.2 &&
        Math.abs(obstacleSide - p.side) < need + 0.6 &&
        Math.abs(obstacleSide) < need + 0.1
      ) {
        side = Math.max(side, obstacleSide + need + 0.05);
        if (obstacle.r > 0.2) state = "mengelak";
        const lateralGap = Math.abs(obstacleSide - p.side);
        if (ahead > 0 && ahead < need + 0.35 && lateralGap < need) speed = 0;
        if (p.restLeft > 0 && Math.hypot(obstacle.x - p.x, obstacle.z - p.z) < need) p.restLeft = 0;
      }
    }

    // Kenderaan pemain yang laju (≥ 0.5 m/s) menghala ke arahnya: mengelak ke sisi.
    if (!player.onFoot && playerSpeed >= 0.5) {
      const ux = player.vx / playerSpeed;
      const uz = player.vz / playerSpeed;
      const ax = p.x - player.x;
      const az = p.z - player.z;
      const along = ax * ux + az * uz;
      const offset = ax * -uz + az * ux;
      if (player.badan && p.fade > 0.5 && touches(player.badan, player, p)) {
        const kmj = playerSpeed * 3.6;
        if (kmj >= KNOCK_KMH) {
          // Terdorong ke hadapan bersama kenderaan dan ke sisi laluannya.
          const maju = Math.min(4, playerSpeed * 0.36);
          let sisi = (offset >= 0 ? 1 : -1) * 3.2;
          // Dilanggar tepat di tengah: tolak ke arah jalan yang lapang, bukan ke celah motor dan bangunan.
          if (Math.abs(offset) < 0.3 && towardRoadSign(p.direction) * (isAlongX(p.direction) ? ux : -uz) * sisi < 0)
            sisi = -sisi;
          p.jatuh = { t: 0, kmj, vx: ux * maju - uz * sisi, vz: uz * maju + ux * sisi };
          p.state = "jatuh";
          // Klip jatuh rebah ke belakang, jadi orang itu menghadap arah datangnya hentaman.
          p.heading = Math.atan2(-p.jatuh.vx, -p.jatuh.vz);
          p.speed = p.restLeft = p.talking = 0;
          p.sedar = undefined;
          continue;
        }
      }
      const membelakangi = Math.sin(p.heading) * ux + Math.cos(p.heading) * uz > 0.5;
      const had = Math.min(playerSpeed * DODGE_AHEAD_FACTOR + 2, membelakangi ? HEAR_RANGE : DODGE_RANGE);
      const nampak = along > -DODGE_BACK && along < had && Math.abs(offset) < NOTICE_SIDE;
      p.sedar = nampak ? (p.sedar ?? 0) + dt : undefined;
      if (Math.abs(offset) < DODGE_SIDE_LIMIT && (p.sedar ?? 0) >= REACT_MIN + REACT_RANGE * (p.phase ?? 0.5)) {
        state = "mengelak";
        const parallel = Math.abs(dx * ux + dz * uz) > DODGE_PARALLEL_MIN;
        speed = parallel ? DODGE_PARALLEL_SPEED * p.cruise : 0;
        if (parallel) {
          const playerLateral = isAlongX(p.direction) ? player.z : player.x;
          side = towardRoadSign(p.direction) * (playerLateral - p.lane) + DODGE_LANE_SHIFT;
          sideRate = DODGE_SIDE_RATE;
        } else {
          const relative = isAlongX(p.direction) ? p.x - player.x : p.z - player.z;
          const away = relative >= 0 ? 1 : -1;
          const nextAlong = p.along + away * DODGE_SPEED * dt;
          if (Math.abs(relative) < DODGE_AWAY_RANGE) {
            if (away === sign) {
              const reachesCorner = sign * (p.goal - nextAlong) <= 0;
              p.along = reachesCorner ? p.goal - sign * 1e-7 : nextAlong;
              if (reachesCorner && !p.crossing) {
                p.direction = ((p.direction + 1) % 4) as WalkDirection;
                const oldLane = p.lane;
                p.lane = p.along;
                p.along = oldLane + axisSign(p.direction) * 0.01;
                p.side = 0;
                p.goal = nextCorner(p.direction, p.along);
              }
            } else {
              p.along = nextAlong;
            }
          }
        }
      }
    } else p.sedar = undefined;

    // Beratur: berhenti jika ada orang dalam 0.95 m di hadapan. Susunan indeks
    // memutuskan siapa mengalah supaya dua orang tidak saling menunggu.
    for (let j = 0; j < now.length; j++) {
      const other = now[j];
      if (other === p || other.fade === 0 || other.restLeft > 0) continue;
      const ox = other.x - p.x;
      const oz = other.z - p.z;
      const distance = Math.hypot(ox, oz);
      if (
        distance < FOLLOW_GAP &&
        ox * dx + oz * dz > FOLLOW_AHEAD_FRACTION * distance &&
        (other.direction === p.direction || j < i)
      ) {
        speed = 0;
      }
    }

    if (state !== "mengelak") side = Math.min(side, MAX_SIDE_OFFSET);
    const sideDelta = side - p.side;
    const sideMove = Math.sign(sideDelta) * Math.min(Math.abs(sideDelta), sideRate * dt);
    p.side += sideMove;

    if (speed > 0) {
      const left = sign * (p.goal - p.along);
      // Semasa mengelak ke sisi, kelajuan sepanjang jalan dikurangkan supaya langkah tidak mengelongsor.
      const sideFactor =
        sideRate < 2 && dt > 0 ? Math.sqrt(Math.max(0.2, 1 - (sideMove / dt / WALK_SPEED_FOR_SIDE) ** 2)) : 1;
      const step = Math.min(speed * dt * sideFactor, left);
      p.along += sign * step;
      if (left - step < 1e-6) {
        if (p.crossing) {
          p.crossing = false;
          p.goal = nextCorner(p.direction, p.along);
        } else {
          const crossedLine = Math.round(p.goal + sign * WALK_LINE);
          const canCross = Math.abs(crossedLine) < TRANSIT_LIMIT && Math.abs(p.lane) < 154.9 + 0.01;
          if (canCross && (p.state === "menunggu" || rng() < CROSS_PROBABILITY)) {
            state = "menunggu";
            if (
              gapClearForCrossing(p.direction, p.lane, crossedLine, ctx.cars) &&
              !playerApproaching(p.direction, p.lane, crossedLine, player) &&
              Math.abs(p.side) < 0.05
            ) {
              p.crossing = true;
              p.goal = crossedLine + sign * WALK_LINE;
              state = "melintas";
            } else {
              p.goal = p.along + sign * 1e-7;
            }
          } else if (Math.abs(p.side) < 0.05) {
            // Belok mengikut blok.
            p.direction = ((p.direction + 1) % 4) as WalkDirection;
            const oldLane = p.lane;
            p.lane = p.along;
            p.along = oldLane;
            p.side = 0;
            p.goal = nextCorner(p.direction, p.along);
          } else {
            p.goal = p.along + sign * 1e-7;
          }
        }
      }
    } else if (p.state === "menunggu" && !p.crossing && state === "jalan") {
      state = "menunggu";
    }

    const oldX = p.x;
    const oldZ = p.z;
    placeAlong(p);
    p.state = p.crossing && state === "jalan" ? "melintas" : state;
    const moved = Math.hypot(p.x - oldX, p.z - oldZ);
    p.speed = moved / Math.max(dt, 1e-6);
    if (p.restLeft <= 0) p.talking = 0;
    if (moved > 1e-4) p.heading = Math.atan2(p.x - oldX, p.z - oldZ);
  }

  return now;
}
