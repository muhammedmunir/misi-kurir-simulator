/** Lori Raju membawa kenderaan yang rosak: roda dua di atas katil, kereta dan van ditunda dengan palang. */
import { type Titik, cariLaluan } from "@/navigation/laluan";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car-body";
import { type VehicleModel, isCarLike } from "@/vehicles/catalog";
import { create } from "zustand";

export interface Jalur extends Titik {
  heading: number;
}

/** Lorong kiri dari garis tengah jalan (m). */
const LORONG = 2.8;
/** Panjang jalan lurus yang diperlukan, dan jarak mula dari simpang. */
const LURUS = 30;
const MULA = 8;
/** Jalan di hadapan bengkel, apabila tiada bahagian lurus dari tempat kenderaan itu rosak. */
const DEPAN_BENGKEL: Jalur = { x: 24, z: -LORONG, heading: Math.PI / 2 };

export function jalurTunda(dari: Titik, ke: Titik): Jalur {
  const laluan = cariLaluan(dari, ke);
  for (let i = 0; i < laluan.length - 1; i++) {
    const [a, b] = [laluan[i], laluan[i + 1]];
    const panjang = Math.hypot(b.x - a.x, b.z - a.z);
    if (panjang < LURUS) continue;
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const s = Math.min(MULA, panjang - LURUS + 2);
    return { x: a.x + sin * s + cos * LORONG, z: a.z + cos * s - sin * LORONG, heading };
  }
  return DEPAN_BENGKEL;
}

/** Bampar belakang lori dari pusatnya (m). */
const BELAKANG = 3.31;
export const PALANG = 1.1;

/** Kedudukan kenderaan dari pusat lori: `z` ke belakang, `y` di atas jalan. */
export function tempatDiangkut(kind: VehicleModel["kind"]): { y: number; z: number } {
  if (kind === "kereta" || kind === "van" || kind === "lori")
    return { y: 0, z: -(BELAKANG + PALANG + carBody(kind).length / 2) };
  return { y: tunda.lantai, z: -1 };
}

const TEMPOH = 4.2;
/** Masa nyata paling lama: model yang lambat dimuat turun tidak menahan pemain. */
const HAD_MS = 8000;

export const useTunda = create<{ jalur: Jalur | null; tajuk: string; anak: string }>(() => ({
  jalur: null,
  tajuk: "",
  anak: "",
}));

/** `pentas`: dunia 3D sudah dipasang. `sedia`: lori sudah kelihatan, jadi masa boleh berjalan.
 * `lantai`: tinggi katil lori yang dilukis (m). */
export const tunda = { pentas: false, sedia: false, t: 0, lantai: 1.0944 };
let selepas: (() => void) | null = null;
let jam = 0;

export const lajuTunda = () => (tunda.sedia ? 2.4 + 1.7 * tunda.t : 0);

/** Pusat lori sekarang. */
export function tempatLori(j: Jalur): Titik {
  const s = 2.4 * tunda.t + 0.85 * tunda.t ** 2;
  return { x: j.x + Math.sin(j.heading) * s, z: j.z + Math.cos(j.heading) * s };
}

export function tamatTunda(): void {
  const buat = selepas;
  batalTunda();
  buat?.();
}

export function batalTunda(): void {
  window.clearTimeout(jam);
  selepas = null;
  Object.assign(tunda, { sedia: false, t: 0 });
  if (useTunda.getState().jalur) useTunda.setState({ jalur: null });
}

/** Tunjukkan lori bertolak, kemudian `selesai`. Tanpa dunia 3D atau dengan gerakan dikurangkan: `false`, tiada adegan. */
export function tunjukTunda(
  dari: Titik,
  ke: Titik,
  teks: { tajuk: string; anak: string },
  selesai: () => void,
): boolean {
  if (!tunda.pentas || useGameStateStore.getState().settings.reducedMotion) {
    return false;
  }
  batalTunda();
  selepas = selesai;
  jam = window.setTimeout(tamatTunda, HAD_MS);
  useTunda.setState({ jalur: jalurTunda(dari, ke), ...teks });
  return true;
}

export function langkahTunda(dt: number): void {
  if (!tunda.sedia) return;
  tunda.t += dt;
  if (tunda.t >= TEMPOH) tamatTunda();
}

export const diatasKatil = (kind: VehicleModel["kind"] | undefined) => !isCarLike(kind);
