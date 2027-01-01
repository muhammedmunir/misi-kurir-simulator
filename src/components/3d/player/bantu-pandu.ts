/**
 * Bantuan memandu untuk kawalan sentuh. Papan kekunci tidak melaluinya, dan fizik kenderaan tidak berubah: modul ini
 * hanya melaraskan minyak, brek dan stereng seperti yang dibuat oleh penunggang sebenar.
 */
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "../road-tiles";
import type { PlayerInput } from "./input";

/** Hendal yang ditolak dengan ibu jari mengekalkan laju bandar (50 km/j); pedal minyak melepasi had ini. */
export const LAJU_BANDAR = 14;
/** Laju semasa stereng dipusing penuh: cukup perlahan untuk membelok di simpang dua lorong. */
export const LAJU_SELEKOH = 6.2;
/** Sudut (rad) dari paksi jalan yang masih diluruskan apabila ibu jari di tengah. */
const LURUS = 0.35;
const LAJU_LURUS = 3;
const GARIS = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];

const had = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const atasJalan = (v: number) => GARIS.some((g) => Math.abs(v - g) < ROAD_WIDTH / 2);

export function bantuPandu(
  input: PlayerInput,
  motor: { x: number; z: number; heading: number; speed: number },
  lajuPuncak: number,
): PlayerInput {
  if (!input.sentuh || input.brake) return input;
  let { forward, right } = input;
  const { speed, heading } = motor;
  if (forward > 0.15) {
    const puncak = input.santai ? Math.min(lajuPuncak, LAJU_BANDAR) : lajuPuncak;
    const sasaran = puncak + (Math.min(puncak, LAJU_SELEKOH) - puncak) * Math.min(1, Math.abs(right));
    if (speed > sasaran + 0.5) forward = -had((speed - sasaran) * 0.4, 0.16, 1);
    else if (sasaran < lajuPuncak) forward *= had((sasaran - speed) * 0.8, 0, 1);
  }
  if (right === 0 && speed > LAJU_LURUS) {
    const paksi = Math.round(heading / (Math.PI / 2));
    const beza = paksi * (Math.PI / 2) - heading;
    // Paksi genap menghala sepanjang z, jadi jalannya dikenali melalui x.
    if (Math.abs(beza) < LURUS && atasJalan(paksi % 2 === 0 ? motor.x : motor.z)) right = had(-beza * 1.6, -0.3, 0.3);
  }
  return { ...input, forward, right };
}
