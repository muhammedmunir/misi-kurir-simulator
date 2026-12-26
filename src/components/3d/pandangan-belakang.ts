/** Kawasan yang dilihat cermin sisi. Benda di sini kekal dilukis walaupun berada di belakang kamera utama. */
import { type Box3, Frustum, Matrix4, type PerspectiveCamera, type Sphere } from "three";

export const pandanganBelakang = {
  aktif: false,
  /** Cermin dilukis semula sekali setiap beberapa bingkai. */
  setiap: 4,
  frustum: new Frustum(),
};
const unjuran = new Matrix4();

export function aturPandanganBelakang(kamera: PerspectiveCamera) {
  kamera.updateMatrixWorld();
  pandanganBelakang.frustum.setFromProjectionMatrix(
    unjuran.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse),
  );
  pandanganBelakang.aktif = true;
}
export const kotakDalamCermin = (kotak: Box3) =>
  pandanganBelakang.aktif && pandanganBelakang.frustum.intersectsBox(kotak);
export const sferaDalamCermin = (sfera: Sphere) =>
  pandanganBelakang.aktif && pandanganBelakang.frustum.intersectsSphere(sfera);
