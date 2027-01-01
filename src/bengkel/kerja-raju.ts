/**
 * Raju datang ke kenderaan, mencangkung dan membaikinya.
 *
 * Bayaran dan kesan servis disimpan sebaik butang ditekan; modul ini hanya menggerakkan orangnya. Jika dia tiada di
 * bengkel, panel menunjukkan hasilnya terus.
 */
import { bunyiSepana } from "@/audio/sound";
import { type Titik, elakKenderaan } from "@/components/3d/player/elak-kenderaan";
import { angleDelta } from "@/components/3d/world-collision";
import { WATAK } from "@/malam/watak";
import { MathUtils } from "three";
import { create } from "zustand";
import type { JenisNaik } from "./naik-taraf";

export type Kerja = "servis" | JenisNaik;
/** `siap` 0 hingga 1; panel menaikkan meter keadaan mengikutnya. */
export const useKerjaRaju = create<{ jenis: Kerja | null; siap: number }>(() => ({ jenis: null, siap: 0 }));

export interface BadanKenderaan extends Titik {
  heading: number;
  w: number;
  l: number;
  h: number;
  rodaDua: boolean;
}
export interface TempatKerja extends Titik {
  /** Arah Raju menghadap (rad). */
  arah: number;
  /** Titik sepana pada badan kenderaan. */
  tangan: { x: number; y: number; z: number };
  cangkung: boolean;
}

const MASA = { turun: 0.45, kerja: 3.1, bangun: 0.45 };
const LAJU = 1.9;
/** Tarikan sepana setiap saat. */
const KADAR = 1.5;
/** Jarak badan Raju dari permukaan yang dibaiki. */
const RUANG = { cangkung: 0.5, berdiri: 0.42 };

export const raju = {
  x: WATAK.raju.x,
  z: WATAK.raju.z,
  arah: WATAK.raju.arah,
  laju: 0,
  /** Kelihatan di bengkel; ditulis oleh `kemasWatak`. */
  ada: false,
  /** Menunggu di sisi kenderaan atau sedang bekerja, bukan di tempat biasanya. */
  bertugas: false,
  /** 0 berdiri, 1 mencangkung atau membongkok penuh. */
  turun: 0,
  /** Masa (s) sepana berputar; 0 jika tidak bekerja. */
  putar: 0,
  tempat: null as TempatKerja | null,
};
let t = 0;
let laluan: Titik[] = [];
let tuju: Titik | null = null;

/** Sisi jalan (+z) dipilih supaya bangunan tidak melindungi kerja itu; servis di roda belakang, atau roda depan kereta. */
export function tempatKerja(jenis: Kerja, k: BadanKenderaan, dari: Titik): TempatKerja {
  const depan = { x: Math.sin(k.heading), z: Math.cos(k.heading) };
  const kiri = { x: depan.z, z: -depan.x };
  const nilai = (s: number) => s * (kiri.z * 3 + ((dari.x - k.x) * kiri.x + (dari.z - k.z) * kiri.z) * 0.1);
  const sisi = nilai(1) >= nilai(-1) ? 1 : -1;
  const hujung = jenis === "kapasiti" || (jenis === "pecutan" && !k.rodaDua);
  const cangkung = jenis === "servis" || (jenis === "pecutan" && k.rodaDua);
  const keluar = hujung
    ? { x: depan.x * (jenis === "pecutan" ? 1 : -1), z: depan.z * (jenis === "pecutan" ? 1 : -1) }
    : { x: kiri.x * sisi, z: kiri.z * sisi };
  const sepanjang = hujung
    ? 0
    : jenis === "servis"
      ? k.rodaDua
        ? -0.42
        : k.l * 0.62
      : jenis === "pecutan"
        ? -0.05
        : k.rodaDua
          ? -0.2
          : -k.l * 0.58;
  const tepi = hujung ? k.l : k.w;
  const pusat = { x: k.x + depan.x * sepanjang, z: k.z + depan.z * sepanjang };
  const jauh = tepi + (cangkung ? RUANG.cangkung : RUANG.berdiri);
  const dalam = hujung ? tepi - 0.06 : k.rodaDua ? 0.14 : tepi;
  return {
    x: pusat.x + keluar.x * jauh,
    z: pusat.z + keluar.z * jauh,
    arah: Math.atan2(-keluar.x, -keluar.z),
    tangan: {
      x: pusat.x + keluar.x * dalam,
      y: cangkung ? 0.42 : k.rodaDua ? 0.86 : Math.min(0.95, k.h * 0.6),
      z: pusat.z + keluar.z * dalam,
    },
    cangkung,
  };
}

/** Mula bekerja. Palsu jika Raju tiada: panel menunjukkan hasil serta-merta. */
export function mulaKerja(jenis: Kerja): boolean {
  if (!raju.ada) return false;
  t = 0;
  useKerjaRaju.setState({ jenis, siap: 0 });
  return true;
}
export function hentiKerja() {
  if (useKerjaRaju.getState().jenis) useKerjaRaju.setState({ jenis: null, siap: 0 });
}

function jalanKe(ke: Titik & { arah: number }, k: BadanKenderaan | null, dt: number): boolean {
  if (!tuju || Math.hypot(tuju.x - ke.x, tuju.z - ke.z) > 0.05) {
    tuju = { x: ke.x, z: ke.z };
    laluan = k ? elakKenderaan(raju, tuju, k, k.w, k.l) : [tuju];
  }
  const titik = laluan[0];
  if (titik) {
    const [dx, dz] = [titik.x - raju.x, titik.z - raju.z];
    const baki = Math.hypot(dx, dz);
    const akhir = laluan.length === 1;
    if (baki < (akhir ? 0.02 : 0.12)) laluan.shift();
    else {
      const langkah = Math.min(baki, Math.min(LAJU, akhir ? 0.3 + baki * 4 : LAJU) * dt);
      raju.x += (dx / baki) * langkah;
      raju.z += (dz / baki) * langkah;
      raju.laju = langkah / dt;
      raju.arah = baki > 0.25 ? Math.atan2(dx, dz) : ke.arah;
      return false;
    }
  }
  raju.laju = 0;
  raju.arah = ke.arah;
  return laluan.length === 0;
}

/** Sekali setiap bingkai. `k` ialah kenderaan di hadapan bengkel semasa panel terbuka, atau null. */
export function langkahRaju(dt: number, k: BadanKenderaan | null) {
  const { jenis, siap } = useKerjaRaju.getState();
  if (!k) {
    hentiKerja();
    raju.turun = Math.max(0, raju.turun - dt / MASA.bangun);
    raju.putar = 0;
    if (raju.bertugas && raju.turun === 0 && jalanKe(WATAK.raju, null, dt)) {
      raju.bertugas = false;
      raju.tempat = null;
    }
    return;
  }
  raju.bertugas = true;
  // Sebelum ada kerja dia menunggu di tempat servis, jadi butang servis terus bersambung dengan kerjanya.
  const tempat = tempatKerja(jenis ?? "servis", k, raju.tempat ?? WATAK.raju);
  const bertukar = raju.tempat && Math.hypot(raju.tempat.x - tempat.x, raju.tempat.z - tempat.z) > 0.05;
  if (bertukar && raju.turun > 0) {
    raju.turun = Math.max(0, raju.turun - dt / MASA.bangun);
    raju.putar = 0;
    return;
  }
  raju.tempat = tempat;
  const sampai = jalanKe(tempat, k, dt) && Math.abs(angleDelta(raju.arah, tempat.arah)) < 0.1;
  if (!jenis || !sampai) {
    raju.turun = Math.max(0, raju.turun - dt / MASA.bangun);
    raju.putar = 0;
    return;
  }
  t += dt;
  const akhir = MASA.turun + MASA.kerja;
  raju.turun = MathUtils.clamp(t < akhir ? t / MASA.turun : 1 - (t - akhir) / MASA.bangun, 0, 1);
  const lepas = raju.putar;
  raju.putar = t > MASA.turun && t < akhir ? t - MASA.turun : 0;
  if (raju.putar && (!lepas || Math.floor(raju.putar * KADAR) > Math.floor(lepas * KADAR))) bunyiSepana();
  const baru = Math.floor(MathUtils.clamp((t - MASA.turun) / MASA.kerja, 0, 1) * 25) / 25;
  if (t >= akhir + MASA.bangun) hentiKerja();
  else if (baru !== siap) useKerjaRaju.setState({ siap: baru });
}

/** Sudut tangan kanan pada sepana: tarikan perlahan, kemudian pusing balik dengan pantas. */
export function ayunSepana(masa: number): number {
  const p = (masa * KADAR) % 1;
  return p < 0.65 ? MathUtils.smootherstep(p / 0.65, 0, 1) : 1 - MathUtils.smootherstep((p - 0.65) / 0.35, 0, 1);
}
