/**
 * Panggilan pelanggan: selepas bertolak, seorang pelanggan kadang-kadang meminta parselnya didahulukan sebelum waktu
 * tertentu. Ia hanya datang apabila ada pilihan sebenar, iaitu sekurang-kurangnya dua alamat, dan paling banyak sekali
 * bagi setiap manifest.
 */
import { isBulk } from "@/delivery/bulk";
import { isPallet } from "@/delivery/pallet";
import type { DeliverySession } from "@/types/delivery";
import { PREMISES } from "@/world/premises";
import { ALAMAT_TUTUP } from "@/world/waktu-kerja";

export interface Panggilan {
  manifest: string;
  zoneId: string;
  /** Minit permainan terakhir yang masih mendapat bonus. */
  hingga: number;
  bonus: number;
  selesai?: boolean;
}

type Titik = { x: number; z: number };
/** Pelanggan menelefon selepas kurier berada di jalan, bukan sebaik panel gudang ditutup. */
const SELEPAS_MS = 15_000;
/** Turun, mengambil parsel, berjalan ke pintu dan lampu isyarat. */
const LONGGAR = 45;

/** Separuh daripada manifest mendapat panggilan; tetap bagi manifest yang sama supaya muat semula tidak mengubahnya. */
const cincang = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function pilihPanggilan(
  s: DeliverySession,
  {
    kini,
    minit,
    dari,
    laju,
    zon,
  }: {
    kini: number;
    minit: number;
    dari: Titik;
    laju: number;
    zon: (id: string) => { position: Titik; receiverHome?: boolean } | undefined;
  },
): Panggilan | null {
  if (s.phase !== "delivering" || !s.manifest || s.handover || s.carry?.length) return null;
  const nombor = cincang(s.manifest.id);
  if (nombor % 2) return null;
  const menunggu = s.cargo.filter((p) => p.status === "out_for_delivery" && !isBulk(p) && !isPallet(p));
  const bertolak = menunggu[0]?.history.find((h) => h.status === "out_for_delivery")?.timestamp;
  if (bertolak === undefined || kini - bertolak < SELEPAS_MS) return null;
  const alamat = [...new Set(menunggu.map((p) => s.targets[p.id]))].filter((id) => Object.hasOwn(PREMISES, id));
  // Alamat pertama memang sedang dituju; alamat yang tidak pernah ada penerima tidak menelefon.
  const pilihan = alamat.slice(1).filter((id) => zon(id)?.receiverHome !== false);
  const zoneId = pilihan[(nombor >>> 1) % pilihan.length];
  const sasaran = zoneId && zon(zoneId)?.position;
  if (!sasaran) return null;
  const jarak = Math.abs(sasaran.x - dari.x) + Math.abs(sasaran.z - dari.z);
  const hingga = Math.ceil((minit + LONGGAR + jarak / (laju * 0.5)) / 5) * 5;
  if (hingga > ALAMAT_TUTUP) return null;
  return { manifest: s.manifest.id, zoneId, hingga, bonus: 4 + Math.min(6, Math.round(jarak / 40)) };
}

/** Parsel pemanggil didahulukan: papan arah dan tugasan mengikut susunan kargo. */
export function dahulukan(s: DeliverySession, zoneId: string): DeliverySession {
  const milik = s.cargo.filter((p) => s.targets[p.id] === zoneId);
  return { ...s, cargo: [...milik, ...s.cargo.filter((p) => !milik.includes(p))] };
}

export const panggilanAktif = (p: Panggilan | undefined, s: DeliverySession, minit: number): Panggilan | null =>
  p && !p.selesai && p.manifest === s.manifest?.id && s.phase === "delivering" && minit <= p.hingga ? p : null;

export function sahPanggilan(v: unknown): Panggilan | undefined {
  const p = v as Panggilan | null | undefined;
  return typeof p?.manifest === "string" &&
    Object.hasOwn(PREMISES, p.zoneId) &&
    Number.isFinite(p.hingga) &&
    Number.isFinite(p.bonus) &&
    p.bonus >= 0 &&
    p.bonus <= 10
    ? { manifest: p.manifest, zoneId: p.zoneId, hingga: p.hingga, bonus: p.bonus, selesai: p.selesai === true }
    : undefined;
}
