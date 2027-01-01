/**
 * Meletak parsel ke dalam peti basikal atau motor, dan mengeluarkannya semula.
 *
 * Keadaan penghantaran berubah sebaik butang ditekan; modul ini hanya menggerakkan badan: kurier melangkah ke
 * peti, tudung dibuka, parsel dimasukkan dengan tangan. Rupa baharu sahaja yang mendaftarkan peti.
 */
import { type CarryKind, carryKind, ialahMakanan, inHand } from "@/delivery/carry";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { MathUtils, type Object3D, Vector3 } from "three";
import { RUPA_BAHARU } from "../rupa";
import { PLAYER_RADIUS, angleDelta, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { MEJA } from "./petak-gudang";
import { playerMutable, stopped } from "./state";

/** Parsel 0.42 m dikecilkan supaya muat dalam peti basikal dan motor (bukaan 0.39 m). */
const SKALA_PETI = 0.74;
/** Parsel kereta, van dan lori: tiga kotak bertindan berhenti di bawah dagu. */
const SKALA_BESAR = 0.88;
const JARAK_BERDIRI = 0.66;
/** Hadapan meja isihan, di luar jejari badan kurier. */
const BERDIRI_DI_MEJA = MEJA.z - MEJA.dalam / 2 - PLAYER_RADIUS - 0.02;
const LAJU = 1.35;
/** Masa (s) tangan membawa parsel antara badan dan peti. */
const MASA = { masuk: 0.95, keluar: 1.25 };
/** Semasa mengambil: bahagian masa tangan mencapai ke dalam peti sebelum parsel diangkat. */
const CAPAI = 0.28;
/** Bahagian laluan apabila tangan melepaskan parsel ke dalam peti. */
const LEPAS = 0.82;

interface Muatan {
  arah: "masuk" | "keluar";
  bil: number;
  berjalan: number;
  t: number;
  /** Diletak di atas meja isihan, bukan ke dalam peti kenderaan. */
  meja?: Object3D;
  /** Dipanggil sekali apabila parsel sudah di atas meja. */
  diletak?: () => void;
}

/** Selepas meletak di meja, kurier beralih ke tepi supaya parselnya kelihatan. */
const KE_TEPI = 0.62;

export const muatan = {
  aktif: null as Muatan | null,
  /** Peti pada kenderaan aktif; null bagi kereta, van dan lori. */
  peti: null as Object3D | null,
  /** Bukaan tudung peti 0–1. */
  tudung: 0,
};

/** Skala parsel di tangan mengikut kenderaan aktif. */
export function skalaParsel(): number {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  if (!RUPA_BAHARU) return 1;
  return kind === "kereta" || kind === "van" || kind === "lori" ? SKALA_BESAR : SKALA_PETI;
}

/** Mulakan gerakan; false apabila kenderaan ini tiada peti. */
export function mulaMuatan(arah: Muatan["arah"], bil: number, meja?: Object3D, diletak?: () => void): boolean {
  if (!(meja ?? muatan.peti) || bil < 1) return false;
  muatan.aktif = { arah, bil, berjalan: 0, t: 0, meja, diletak };
  return true;
}

/** Tempat parsel dimasukkan atau diletak sekarang. */
export const tujuanMuatan = (): Object3D | null => muatan.aktif && (muatan.aktif.meja ?? muatan.peti);

/** Bilangan parsel yang kelihatan di tangan, termasuk yang sedang dimasukkan ke dalam peti. */
export function parselDiTangan(): number {
  const m = muatan.aktif;
  if (m?.arah === "masuk") return m.t < 1 ? m.bil : 0;
  return inHand(useDeliveryStore.getState().session).length;
}

/** Cara barang di tangan dipegang. Pesanan makanan tidak pernah bercampur dengan parsel. */
export function jenisDiTangan(): CarryKind | "beg" {
  const jenis = carryKind(parselDiTangan());
  if (jenis === "none") return jenis;
  const { cargo } = useDeliveryStore.getState().session;
  return cargo.some((p) => p.status === "out_for_delivery" && ialahMakanan(p)) ? "beg" : jenis;
}

/** Kedudukan pada laluan: 0 di badan, 1 di dalam peti. */
export function laluanMuatan(): { p: number; pegang: boolean } {
  const m = muatan.aktif;
  if (!m) return { p: 0, pegang: true };
  if (m.arah === "masuk") return { p: m.t, pegang: m.t < LEPAS };
  return { p: 1 - Math.max(0, (m.t - CAPAI) / (1 - CAPAI)), pegang: m.t > 0 };
}

const titik = new Vector3();

/** Satu langkah gerakan; memulangkan arah hadap (rad) selagi badan dikawal oleh gerakan ini. */
export function stepMuatan(dt: number): number | null {
  const m = muatan.aktif;
  const tujuan = tujuanMuatan();
  const buka = m && tujuan && !m.meja ? 1 : 0;
  muatan.tudung = MathUtils.damp(muatan.tudung, buka, buka ? 9 : 7, dt);
  if (!m) return null;
  const s = playerMutable;
  if (!tujuan || s.transition || !s.onFoot) {
    muatan.aktif = null;
    return null;
  }
  tujuan.getWorldPosition(titik);
  const { heading } = s.motor;
  const kanan = { x: Math.cos(heading), z: -Math.sin(heading) };
  const sisi = (s.pos.x - titik.x) * kanan.x + (s.pos.z - titik.z) * kanan.z < 0 ? -1 : 1;
  const sudahDiletak = !!m.meja && m.t === 1;
  const dx = titik.x + (m.meja ? (sudahDiletak ? KE_TEPI : 0) : sisi * JARAK_BERDIRI * kanan.x) - s.pos.x;
  const dz = (m.meja ? BERDIRI_DI_MEJA : titik.z + sisi * JARAK_BERDIRI * kanan.z) - s.pos.z;
  const baki = Math.hypot(dx, dz);
  s.vel = stopped;
  if ((m.t === 0 || sudahDiletak) && baki > 0.04 && m.berjalan < 2.2) {
    m.berjalan += dt;
    const langkah = Math.min(baki, dt * Math.min(LAJU, 0.3 + baki * 4, 0.5 + m.berjalan * 3));
    const p = resolveCircle(
      { x: s.pos.x + (dx / baki) * langkah, z: s.pos.z + (dz / baki) * langkah },
      PLAYER_RADIUS,
      COLLIDERS,
    );
    s.footSpeed = Math.hypot(p.x - s.pos.x, p.z - s.pos.z) / dt;
    s.pos.set(p.x, s.pos.y, p.z);
    return baki > 0.35 && !sudahDiletak ? Math.atan2(dx, dz) : Math.atan2(titik.x - s.pos.x, titik.z - s.pos.z);
  }
  s.footSpeed = 0;
  // Tudung dibuka dahulu, kemudian tangan bergerak.
  if (m.meja || muatan.tudung > 0.55) m.t = Math.min(1, m.t + dt / MASA[m.arah]);
  const hadap = Math.atan2(titik.x - s.pos.x, titik.z - s.pos.z);
  if (m.t < 1) return hadap;
  if (m.meja && !sudahDiletak) {
    m.berjalan = 0;
    m.diletak?.();
  } else muatan.aktif = null;
  return hadap;
}

/** Pusingan badan yang lembut ke arah `hadap`. */
export const pusingKe = (kini: number, hadap: number, dt: number) =>
  kini + angleDelta(hadap, kini) * (1 - Math.exp(-9 * dt));
