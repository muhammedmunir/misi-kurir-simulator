/**
 * Override kamera dev (Pelan 041b tangkapan).
 *
 * `CameraFollow` menulis kamera setiap frame, jadi kamera tidak boleh dipindah
 * dari luar. Modul ini menyimpan override yang disemak `CameraFollow` di awal
 * `useFrame`: jika ada, kamera ditulis ke kedudukan itu dan `CameraFollow`
 * melangkau logik susulan. Override kosong (`null`) = tingkah laku produksi
 * biasa, jadi kos semakan ini hanya satu `if` untuk semua pemain.
 *
 * Didedahkan kepada ujian dan tangkapan melalui `window.__mks.aerialCamera()`.
 */
export type CameraOverride = {
  position: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
} | null;

let current: CameraOverride = null;

export function setCameraOverride(override: CameraOverride): void {
  current = override;
}

export function getCameraOverride(): CameraOverride {
  return current;
}
