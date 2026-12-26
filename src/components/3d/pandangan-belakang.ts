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
/** Kamera di hujung belakang kenderaan, memandang jalan di belakang dan sedikit ke bawah. */
export function letakKameraBelakang(
  kamera: PerspectiveCamera,
  { x, z, heading }: { x: number; z: number; heading: number },
  belakang: number,
  aras: number,
) {
  const [s, c] = [Math.sin(heading), Math.cos(heading)];
  kamera.position.set(x + s * belakang, aras, z + c * belakang);
  kamera.lookAt(x + s * (belakang - 10), aras - 0.5, z + c * (belakang - 10));
}
export const kotakDalamCermin = (kotak: Box3) =>
  pandanganBelakang.aktif && pandanganBelakang.frustum.intersectsBox(kotak);
export const sferaDalamCermin = (sfera: Sphere) =>
  pandanganBelakang.aktif && pandanganBelakang.frustum.intersectsSphere(sfera);
