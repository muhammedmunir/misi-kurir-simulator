/** Semasa panel stesen terbuka, kamera mendekati pam dan kenderaan supaya isian atau cas kelihatan. */
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { PUNCA, letakTangki, sisiDari } from "./aksi-stesen";
import { playerMutable as s } from "./state";

const MASUK = 0.8;
const FOV = 42;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const kanan = new Vector3();
const sasar = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();
let t = 0;

/** Pam, palam atau slot bateri yang paling dekat dengan kenderaan. */
function puncaDekat() {
  let dekat = PUNCA[0].punca[0];
  let jarak = Number.POSITIVE_INFINITY;
  for (const p of PUNCA.flatMap((st) => st.punca)) {
    const d = Math.hypot(p.pos.x - s.motor.x, p.pos.z - s.motor.z) + Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z);
    if (d < jarak) [dekat, jarak] = [p, d];
  }
  return dekat;
}

/** Kamera di pam: di celah kenderaan dan pam untuk kereta, van dan lori; di seberang pelana untuk motor. */
function susunPam(pam: Vector3) {
  const { x, z, heading } = s.motor;
  const sisi = sisiDari(pam);
  const depan = { x: Math.sin(heading), z: Math.cos(heading) };
  // Ke pam, tegak lurus kepada badan kenderaan.
  const ke = { x: Math.cos(heading) * sisi, z: -Math.sin(heading) * sisi };
  const tangki = letakTangki("muncung", sisi).pos;
  const roda4 = ["kereta", "van", "lori"].includes(modelOf(useGameStateStore.getState().activeVehicleId)?.kind ?? "");
  if (roda4) {
    pusat.copy(tangki).lerp(pam, 0.55).setY(1.12);
    const undur = Math.max(0, (tangki.x - pam.x) * depan.x + (tangki.z - pam.z) * depan.z) + 2.9;
    mata.set(pusat.x - depan.x * undur + ke.x * 0.12, 1.85, pusat.z - depan.z * undur + ke.z * 0.12);
    return;
  }
  pusat.set(x + (pam.x - x) * 0.42, 0.98, z + (pam.z - z) * 0.42);
  mata.set(x - ke.x * 2.25 - depan.x * 1.55, 1.95, z - ke.z * 2.25 - depan.z * 1.55);
}

function susun(saiz: { h: number; d: number }) {
  const punca = puncaDekat();
  if (punca.jenis === "muncung") return susunPam(punca.pos);
  const pam = punca.pos;
  pusat.set((pam.x + s.motor.x) / 2, Math.min(1.15, saiz.h * 0.5 + 0.35), (pam.z + s.motor.z) / 2);
  // Pandang tegak lurus kepada garis pam ke kenderaan, dari sisi kurier berdiri.
  const [dx, dz] = [s.motor.x - pam.x, s.motor.z - pam.z];
  const panjang = Math.hypot(dx, dz) || 1;
  const sisi = (s.pos.x - pusat.x) * dz - (s.pos.z - pusat.z) * dx < 0 ? -1 : 1;
  const jarak = 2.6 + panjang * 0.45 + saiz.d * 0.75;
  mata.set(pusat.x + (dz / panjang) * sisi * jarak, 1.55 + saiz.h * 0.35, pusat.z - (dx / panjang) * sisi * jarak);
}

/** Selepas `CameraFollow`. `saiz` ialah kotak kenderaan aktif. */
export function kameraStesen(kamera: PerspectiveCamera, saiz: { h: number; d: number }, dt: number) {
  const buka = s.onFoot && !s.transition && !!(useFuelStation.getState().station ?? useCharging.getState().station);
  if (!buka && t === 0) return;
  // Tempat kamera dikunci semasa dibuka supaya ia tidak bertukar sisi apabila kurier berjalan ke pam.
  if (t === 0) susun(saiz);
  t = useGameStateStore.getState().settings.reducedMotion
    ? Number(buka)
    : MathUtils.clamp(t + (buka ? dt : -dt) / MASUK, 0, 1);
  const k = MathUtils.smootherstep(t, 0, 1);
  const { innerWidth: W, innerHeight: H } = window;
  const ruang = handoverAim(W, H, document.querySelector(".wh-station")?.getBoundingClientRect() ?? null);
  const separuh = mata.distanceTo(pusat) * Math.tan(MathUtils.degToRad(FOV) / 2);
  matriks.lookAt(mata, pusat, ATAS);
  sasar.copy(pusat).addScaledVector(kanan.setFromMatrixColumn(matriks, 0), (-ruang.x * separuh * W) / H);
  sasar.addScaledVector(kanan.setFromMatrixColumn(matriks, 1), -ruang.y * separuh);
  putar.setFromRotationMatrix(matriks.lookAt(mata, sasar, ATAS));
  kamera.position.lerp(mata, k);
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
}
