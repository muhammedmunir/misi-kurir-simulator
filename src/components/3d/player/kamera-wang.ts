/** Semasa wang dihulur, baki dipulangkan atau QR diimbas, kurier memandang tangan supaya nilainya boleh dibaca. */
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { RUPA_BAHARU } from "../rupa";
import { playerMutable as s } from "./state";
import { tanganBayar } from "./tangan-bayar";

const MASUK = 0.5;
const KELUAR = 0.5;
const FOV = 40;
const ARAS_MATA = 1.62;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const wang = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

let masuk = 0;

/** Pulangkan true sementara kamera memandang tangan yang bertukar wang. */
export function kameraWang(kamera: PerspectiveCamera, dt: number): boolean {
  const pandang = performance.now() < tanganBayar.tumpuHingga && !useGameStateStore.getState().settings.reducedMotion;
  masuk = MathUtils.clamp(masuk + (pandang ? dt / MASUK : -dt / KELUAR), 0, 1);
  if (masuk === 0) return false;
  wang.copy(tanganBayar.tumpu);
  const k = MathUtils.smootherstep(masuk, 0, 1);
  mata.set(s.pos.x, s.pos.y + ARAS_MATA, s.pos.z);
  // Lebih dekat daripada mata sebenar supaya angka boleh dibaca pada skrin telefon.
  mata.lerp(wang, tanganBayar.lebar && RUPA_BAHARU ? 0.02 : 0.25).setY(s.pos.y + ARAS_MATA - 0.04);
  const { innerWidth: W, innerHeight: H } = window;
  const panel = document.querySelector('dialog[data-panel="serah"]')?.getBoundingClientRect() ?? null;
  const ruang = handoverAim(W, H, panel);
  const separuh = mata.distanceTo(wang) * Math.tan(MathUtils.degToRad(FOV) / 2);
  matriks.lookAt(mata, wang, ATAS);
  kanan.setFromMatrixColumn(matriks, 0);
  const sasar = wang.clone().addScaledVector(kanan, (-ruang.x * separuh * W) / H);
  sasar.addScaledVector(kanan.setFromMatrixColumn(matriks, 1), -ruang.y * separuh);
  putar.setFromRotationMatrix(matriks.lookAt(mata, sasar, ATAS));
  const sisi = Math.sign(kamera.position.clone().sub(mata).dot(kanan.setFromMatrixColumn(matriks, 0))) || 1;
  kamera.position.lerp(mata, k).addScaledVector(kanan, sisi * 0.6 * Math.sin(Math.PI * k));
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
  return true;
}

export const hentiWang = () => {
  masuk = 0;
};
