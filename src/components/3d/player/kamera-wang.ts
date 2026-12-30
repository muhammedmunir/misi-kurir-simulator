/** Sebaik pelanggan menghulur wang COD, kurier memandang ke tangannya sebentar supaya nilainya boleh dibaca. */
import { NAMA_WANG } from "@/delivery/wang-kertas";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { playerMutable as s } from "./state";

const MASUK = 0.5;
const TAHAN = 1.5;
const KELUAR = 0.5;
const FOV = 40;
const ARAS_MATA = 1.62;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const wang = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

let masa = -1;
let selesai = "";

/** Pulangkan true sementara kamera memandang wang. `kunci` mengenal pasti serahan ini: pandangan hanya sekali bagi setiap pelanggan. */
export function kameraWang(kamera: PerspectiveCamera, babak: Object3D, kunci: string, dt: number): boolean {
  if (masa < 0) {
    if (selesai === kunci) return false;
    const ada = babak.getObjectByName(NAMA_WANG);
    if (!ada?.visible) return false;
    selesai = kunci;
    if (useGameStateStore.getState().settings.reducedMotion) return false;
    masa = 0;
  }
  masa += dt;
  const t = Math.min(1, masa / MASUK, (MASUK + TAHAN + KELUAR - masa) / KELUAR);
  const ada = babak.getObjectByName(NAMA_WANG);
  if (t <= 0) {
    masa = -1;
    return false;
  }
  // Wang yang sudah disimpan meninggalkan titik terakhirnya.
  if (ada?.visible) ada.getWorldPosition(wang);
  const k = MathUtils.smootherstep(t, 0, 1);
  mata.set(s.pos.x, s.pos.y + ARAS_MATA, s.pos.z);
  // Lebih dekat daripada mata sebenar supaya angka boleh dibaca pada skrin telefon.
  mata.lerp(wang, 0.25).setY(s.pos.y + ARAS_MATA - 0.04);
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
  masa = -1;
  selesai = "";
};
