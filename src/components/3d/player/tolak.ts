import { liveTrafficRects } from "@/lib/npc-traffic";
/**
 * Mendorong basikal atau motor yang mati.
 *
 * Kurier kekal berjalan kaki, jadi kayu kawalan, kamera dan bunyi tidak berubah; kenderaan bergerak di sebelahnya.
 */
import { MathUtils, type Object3D, Vector3 } from "three";
import { rideFit } from "../ride-fit";
import { solveTwoBoneIK } from "../rider-ik";
import { canSprint, stepStamina } from "../stamina";
import { MOTOR_RADIUS, PLAYER_RADIUS, type Rect, angleDelta, moveHeading, resolveCircle } from "../world-collision";
import { AMBANG_GUDANG, COLLIDERS } from "./colliders";
import { GROUND_Y, VIEW_FOLLOW } from "./constants";
import { dekatKenderaan } from "./dekat-kenderaan";
import { type PlayerInput, clearSprintInput } from "./input";
import { playerMutable as s, stopped } from "./state";

/** Laju (m/s): berjalan, berlari anak, dan mengundur. */
const LAJU = { jalan: 1.5, anak: 2.5, undur: 0.7 };
/** Kadar belok paling tinggi (rad/s). */
const PUSING = 1.5;
/** Kurier di sebelah pelana, selangkah di belakang hendal. */
const SISI = 0.5;
const BELAKANG_HENDAL = 0.36;
/** Arah tolakan yang lebih jauh daripada ini dari muka kenderaan bermaksud mengundur (rad). */
const UNDUR_DARI = 2.1;

const hendal = () => rideFit.current?.grip ?? rideFit.current?.bicycle?.grip ?? { x: 0.3, y: 1.05, z: 0.32 };

function tempatBerdiri(sisi: number) {
  const { x, z, heading } = s.motor;
  const maju = hendal().z - BELAKANG_HENDAL;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return { x: x + cos * SISI * sisi + sin * maju, z: z - sin * SISI * sisi + cos * maju };
}

export function mulaTolak(): boolean {
  if (!s.onFoot || s.transition || s.jatuh || !dekatKenderaan()) return false;
  const { x, z, heading } = s.motor;
  const sisi = (s.pos.x - x) * Math.cos(heading) - (s.pos.z - z) * Math.sin(heading) < 0 ? -1 : 1;
  const ke = tempatBerdiri(sisi);
  s.tolak = {
    sisi,
    masuk: 0,
    masa: Math.max(0.35, Math.hypot(ke.x - s.pos.x, ke.z - s.pos.z) / 1.8),
    dari: s.pos.clone(),
  };
  clearSprintInput();
  return true;
}

export function lepasTolak(): void {
  if (!s.tolak) return;
  s.tolak = null;
  s.motor.speed = 0;
  s.motorSteer = 0;
  s.vel = stopped;
  s.footSpeed = 0;
}

/** Satu langkah; memulangkan arah badan kurier, atau null apabila tolakan sudah tamat. */
export function stepTolak(input: PlayerInput, henti: boolean, dt: number): number | null {
  const t = s.tolak;
  if (!t) return null;
  const m = s.motor;
  const berdiri = tempatBerdiri(t.sisi);
  if (t.masuk < 1) {
    const dx = berdiri.x - t.dari.x;
    const dz = berdiri.z - t.dari.z;
    t.masuk = Math.min(1, t.masuk + dt / t.masa);
    s.pos.set(t.dari.x + dx * t.masuk, GROUND_Y, t.dari.z + dz * t.masuk);
    s.footSpeed = Math.hypot(dx, dz) / t.masa;
    return Math.hypot(dx, dz) > 0.3 && t.masuk < 0.7 ? Math.atan2(dx, dz) : m.heading;
  }
  // Pemain atau kenderaan dipindahkan oleh perkara lain: tidur, ditunda, memuat simpanan.
  if (Math.hypot(berdiri.x - s.pos.x, berdiri.z - s.pos.z) > 1.5) {
    lepasTolak();
    return null;
  }
  const angle = henti ? null : moveHeading(s.viewYaw, input.forward, input.right);
  const kuat = Math.min(1, Math.hypot(input.forward, input.right));
  const lari = angle !== null && canSprint(s.stamina, input.sprint, false);
  let laju = 0;
  let pusing = 0;
  if (angle !== null) {
    const beza = angleDelta(angle, m.heading);
    const undur = Math.abs(beza) > UNDUR_DARI;
    const ke = undur ? angleDelta(angle + Math.PI, m.heading) : beza;
    laju = undur ? -LAJU.undur * kuat : (lari ? LAJU.anak : LAJU.jalan) * kuat * Math.max(0.35, Math.cos(beza));
    pusing = MathUtils.clamp(ke * 3, -PUSING, PUSING);
    if (!undur) s.viewYaw += MathUtils.clamp(angleDelta(m.heading, s.viewYaw), -1, 1) * VIEW_FOLLOW * 0.5 * dt;
  }
  m.speed = MathUtils.damp(m.speed, laju, 6, dt);
  m.heading += pusing * dt;
  s.motorSteer = MathUtils.damp(s.motorSteer, MathUtils.clamp(-pusing / PUSING, -1, 1), 8, dt);

  const { x, z } = m;
  const luar = (kotak: Rect[]) => {
    const a = resolveCircle(m, MOTOR_RADIUS, kotak);
    m.x = a.x;
    m.z = a.z;
  };
  m.x += Math.sin(m.heading) * m.speed * dt;
  m.z += Math.cos(m.heading) * m.speed * dt;
  const trafik = liveTrafficRects();
  for (const kotak of [COLLIDERS, AMBANG_GUDANG, trafik]) luar(kotak);
  // Kurier juga tidak menembusi dinding: kenderaan dianjak bersamanya.
  const badan = tempatBerdiri(t.sisi);
  const selamat = resolveCircle(badan, PLAYER_RADIUS, COLLIDERS);
  m.x += selamat.x - badan.x;
  m.z += selamat.z - badan.z;
  for (const kotak of [COLLIDERS, AMBANG_GUDANG]) luar(kotak);
  const maju = (m.x - x) * Math.sin(m.heading) + (m.z - z) * Math.cos(m.heading);
  // Tayar berputar mengikut jarak sebenar, termasuk apabila tersekat pada dinding.
  if (dt > 0) m.speed = MathUtils.clamp(maju / dt, -LAJU.anak, LAJU.anak);

  const akhir = tempatBerdiri(t.sisi);
  s.footSpeed = dt > 0 ? Math.min(3, Math.hypot(akhir.x - s.pos.x, akhir.z - s.pos.z) / dt) : 0;
  s.vel = stopped;
  s.pos.set(akhir.x, GROUND_Y, akhir.z);
  s.stamina = stepStamina(s.stamina, lari && s.footSpeed > 1.8 ? "run" : "rest", dt);
  return m.heading - t.sisi * 0.14;
}

interface Orang {
  tunduk: number;
  genggam: (number | null)[];
}
const sasar = new Vector3();
const siku = new Vector3();
let asal: { tulang: Object3D; putar: Object3D["quaternion"] }[] = [];
let memegang = false;
const SENDI = ["shoulder", "elbow", "wrist"] as const;

export function pulihTolak(akar: Object3D): void {
  for (const { tulang, putar } of asal) tulang.quaternion.copy(putar);
  asal = [];
  if (!memegang) return;
  memegang = false;
  const orang = akar.userData.watak as Orang | undefined;
  if (orang) orang.tunduk = 0;
  orang?.genggam.fill(null);
}

/** Satu tangan pada hendal di sisi kurier, satu lagi pada pelana. */
export function poseTolak(akar: Object3D, motor: Object3D | null): void {
  const t = s.tolak;
  if (!t || t.masuk < 0.7 || !motor) return;
  memegang = true;
  const orang = akar.userData.watak as Orang | undefined;
  const simpan = (nama: string) => {
    const tulang = akar.getObjectByName(nama);
    if (tulang && !orang) asal.push({ tulang, putar: tulang.quaternion.clone() });
    return tulang;
  };
  if (orang) orang.tunduk = 0.85;
  else simpan("spine")?.rotateX(0.34);
  motor.updateWorldMatrix(true, false);
  akar.updateWorldMatrix(true, true);
  const g = hendal();
  const pelana = rideFit.current?.seat ?? rideFit.current?.bicycle?.seat ?? { y: 0.8, z: -0.1 };
  // Tangan yang jauh dari kenderaan memegang hendal; tangan di sebelah pelana menolak pelana.
  for (const tangan of [1, -1] as const) {
    const padaHendal = tangan === t.sisi;
    const [bahu, lengan, hujung] = SENDI.map((n) => simpan(`${n}${tangan}`));
    if (!bahu || !lengan || !hujung) continue;
    if (padaHendal) sasar.set(t.sisi * g.x, g.y + 0.045, g.z - 0.084);
    else sasar.set(t.sisi * 0.1, pelana.y + 0.07, pelana.z + 0.12);
    solveTwoBoneIK(
      bahu,
      lengan,
      hujung,
      motor.localToWorld(sasar),
      akar.localToWorld(siku.set(tangan * 0.6, 0.6, -0.5)),
    );
    if (orang) orang.genggam[tangan === 1 ? 0 : 1] = padaHendal ? 0.85 : 0.25;
  }
}

/** Kenderaan condong sedikit ke arah orang yang menolaknya (rad). */
export const condongTolak = (): number => (s.tolak ? -s.tolak.sisi * 0.07 * s.tolak.masuk : 0);
