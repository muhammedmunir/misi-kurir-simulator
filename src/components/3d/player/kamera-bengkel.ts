/** Semasa panel bengkel terbuka, kamera berayun perlahan mengelilingi kenderaan yang sedang dinaik taraf. */
import { kenderaanDiBengkel, useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { playerMutable as s } from "./state";

const MASUK = 0.9;
const FOV = 42;
/** Ayunan kiri dan kanan (rad), dari sisi jalan supaya bangunan bengkel kekal menjadi latar. */
const AYUN = 0.85;
const TEMPOH = 16;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

let t = 0;
let masa = 0;

/** Selepas `CameraFollow`. `saiz` ialah kotak kenderaan aktif. */
export function kameraBengkel(kamera: PerspectiveCamera, saiz: { h: number; d: number }, dt: number) {
  const buka = useTempat.getState().buka?.jenis === "bengkel" && s.onFoot && kenderaanDiBengkel(s.motor);
  if (!buka && t === 0) return;
  const tegun = useGameStateStore.getState().settings.reducedMotion;
  if (t === 0) masa = 0;
  t = tegun ? Number(buka) : MathUtils.clamp(t + (buka ? dt : -dt) / MASUK, 0, 1);
  if (!tegun) masa += dt;
  const k = MathUtils.smootherstep(t, 0, 1);
  const sudut = tegun ? 0.5 : AYUN * Math.sin((masa / TEMPOH) * Math.PI * 2 + 0.6);
  const jarak = saiz.d * 1.15 + 2.1;
  pusat.set(s.motor.x, saiz.h * 0.5, s.motor.z);
  mata.set(pusat.x + Math.sin(sudut) * jarak, saiz.h * 0.55 + 0.75, pusat.z + Math.cos(sudut) * jarak);
  // Kenderaan duduk di tengah ruang yang tidak diliputi panel.
  const { innerWidth: W, innerHeight: H } = window;
  const ruang = handoverAim(W, H, document.querySelector(".wh-tempat")?.getBoundingClientRect() ?? null);
  const separuh = mata.distanceTo(pusat) * Math.tan(MathUtils.degToRad(FOV) / 2);
  kanan.set(Math.cos(sudut), 0, -Math.sin(sudut));
  pusat.addScaledVector(kanan, (-ruang.x * separuh * W) / H).addScaledVector(ATAS, -ruang.y * separuh);
  putar.setFromRotationMatrix(matriks.lookAt(mata, pusat, ATAS));
  kamera.position.lerp(mata, k);
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
}
