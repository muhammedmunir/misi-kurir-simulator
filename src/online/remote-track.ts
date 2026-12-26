import { KIND_MAX_SPEED, type PosMessage, wrapHeading } from "./presence";

export const INTERP_DELAY_MS = 150;
export const MAX_EXTRAPOLATE_MS = 300;
export const FADE_AFTER_MS = 3000;
export const REMOVE_AFTER_MS = 4000;
const LOMPAT_M = 12;
const LAJU_MAKS = 45;
const LEBIHAN_LAJU = 1.5;
type Pose = Pick<PosMessage, "x" | "z" | "h" | "vk" | "s">;
type Sample = Pose & { at: number };
export type RemoteTrack = Sample[];

export function createTrack(): RemoteTrack {
  return [];
}

export function pushSample(track: RemoteTrack, pose: Pose, at: number): void {
  const last = track.at(-1);
  if (last && at < last.at) return;
  if (last && at === last.at) track.pop();
  // Lompatan (tidur, dipindahkan) muncul terus di tempat baharu, bukan meluncur merentas bandar.
  const lompat = last && Math.hypot(pose.x - last.x, pose.z - last.z) > LOMPAT_M + (LAJU_MAKS * (at - last.at)) / 1000;
  if (last && (lompat || at - last.at >= REMOVE_AFTER_MS)) track.length = 0;
  track.push({ ...pose, at });
  if (track.length > 10) track.shift();
}

/**
 * Pekali anjakan sampel terakhir untuk meramal `ms` ke hadapan. Dua mesej yang tiba bertindih (rangkaian
 * tersekat, telefon perlahan) kelihatan seperti pecutan besar, jadi jaraknya dihadkan oleh kelajuan sebenar.
 */
function ramalan(prev: Sample, last: Sample, ms: number): number {
  const langkah = Math.hypot(last.x - prev.x, last.z - prev.z);
  if (langkah === 0) return 0;
  const laju = Math.min(Math.abs(last.s), KIND_MAX_SPEED[last.vk]) * LEBIHAN_LAJU;
  return Math.min(ms / (last.at - prev.at), (laju * ms) / 1000 / langkah);
}

export function sampleTrack(track: RemoteTrack, now: number): (Pose & { opacity: number }) | null {
  const first = track[0];
  const last = track.at(-1);
  if (!first || !last) return null;
  const age = now - last.at;
  if (age >= REMOVE_AFTER_MS) return null;
  const opacity = 1 - Math.max(0, age - FADE_AFTER_MS) / (REMOVE_AFTER_MS - FADE_AFTER_MS);
  const display = now - INTERP_DELAY_MS;
  if (display <= first.at) return { ...first, opacity };
  for (let i = 1; i < track.length; i++) {
    const b = track[i];
    if (display > b.at) continue;
    const a = track[i - 1];
    const f = (display - a.at) / (b.at - a.at);
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      h: wrapHeading(a.h + wrapHeading(b.h - a.h) * f),
      s: a.s + (b.s - a.s) * f,
      vk: f < 1 ? a.vk : b.vk,
      opacity,
    };
  }
  const prev = track.at(-2);
  const f = prev ? ramalan(prev, last, Math.min(display - last.at, MAX_EXTRAPOLATE_MS)) : 0;
  return {
    ...last,
    x: last.x + (last.x - (prev?.x ?? last.x)) * f,
    z: last.z + (last.z - (prev?.z ?? last.z)) * f,
    opacity,
  };
}
