/**
 * Keadaan dan tenaga kenderaan dalam akaun (Pelan 032 langkah 6). Peranti melaporkan haus; nilainya hanya boleh turun.
 * Setiap yang menaikkannya (servis, isian, tundaan) dikira harganya di sini dan dibayar daripada wang akaun.
 */
import { kosServis } from "@/bengkel/naik-taraf";
import { KEADAAN_TUMPANG, ROSAK, bolehTumpang, hantarPetrol, kosTunda } from "@/bengkel/rosak";
import { zoneById } from "@/lib/delivery-system";
import type { HausMessage, RalatKekal } from "@/online/protocol";
import type { Vehicle } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";
import { CHARGE_STATIONS, energyStationFor } from "@/vehicles/charge-stations";
import { swapCost } from "@/vehicles/charging";
import { refillCost } from "@/vehicles/energy";
import { FUEL_STATIONS } from "@/vehicles/fuel-station-map";
import { rekodPinjaman } from "@/vehicles/garage";

/** Keadaan 0–100 dan tenaga 0–1 sebagai pecahan tangki, kerana naik taraf tangki hanya wujud dalam permainan solo. */
export type NilaiHaus = [keadaan: number, tenaga: number];
/** Panggilan antara objek Cloudflare tidak mengekalkan panjang tatasusunan dalam jenisnya; `hausSah` menyemaknya. */
export type Haus = Record<string, number[]>;
export const HAUS_BAHARU: readonly number[] = [100, 1];

type Titik = { x: number; z: number };
type Rekod = { money: number; vehicles: readonly string[]; haus?: Haus };
export type HasilLaksana = { ok: true; money: number; nilai: NilaiHaus; pindah?: Titik } | { ok: false; e: RalatKekal };

const BENGKEL = "zone-delivery-7";
/** Kurier berdiri di sebelah kenderaan yang diletakkan di petak, jadi jejarinya lebih longgar daripada petak itu. */
const DEKAT = 24;
const TENAGA_HABIS = 0.001;
/** Bateri yang diberi apabila kurier tidak mampu membayar cas selepas ditunda. */
export const CAS_PERCUMA = 0.15;
export const WANG_CAS = 5;

const dekat = (a: Titik | undefined, b: Titik) => !!a && Math.hypot(a.x - b.x, a.z - b.z) <= DEKAT;
const sen = (v: number) => Math.round(v * 100) / 100;
const bulat = (v: number) => Math.round(v * 1e5) / 1e5;

export const hausSah = (v: unknown): v is NilaiHaus =>
  Array.isArray(v) &&
  v.length === 2 &&
  v.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) &&
  v[0] <= 100 &&
  v[1] <= 1;

/** Pecahan tangki; kenderaan tanpa tangki sentiasa penuh. */
export function pecahan(v: Pick<Vehicle, "fuel" | "specs">): number {
  const { fuelCapacity } = v.specs;
  return fuelCapacity > 0 ? bulat(Math.min(1, Math.max(0, v.fuel / fuelCapacity))) : 1;
}
export const hausDaripada = (v: Vehicle): NilaiHaus => [sen(v.condition), pecahan(v)];
export const pakaiHaus = (v: Vehicle, [condition, t]: readonly number[]): Vehicle => ({
  ...v,
  condition,
  fuel: v.specs.fuelCapacity * t,
});

export function laksanaHaus(rekod: Rekod, m: HausMessage, spot: Titik | undefined): HasilLaksana {
  const model = modelOf(m.id);
  if (!model || !rekod.vehicles.includes(m.id)) return { ok: false, e: "kenderaan" };
  const [k0, t0] = rekod.haus?.[m.id] ?? HAUS_BAHARU;
  const k = Math.min(k0, m.k);
  const t = Math.min(t0, m.n);
  if (!m.b) return { ok: true, money: rekod.money, nilai: [k, t] };

  const v = pakaiHaus(rekodPinjaman(m.id), [k, t]);
  const muatan = v.specs.fuelCapacity;
  const gagal = (e: RalatKekal): HasilLaksana => ({ ok: false, e });
  const bayar = (kos: number, nilai: NilaiHaus, pindah?: Titik): HasilLaksana =>
    // Baki yang dihabiskan boleh berbeza sesen selepas dibundarkan.
    rekod.money + 0.011 < kos
      ? gagal("wang")
      : { ok: true, money: Math.max(0, sen(rekod.money - kos)), nilai, ...(pindah ? { pindah } : {}) };
  const bengkel = zoneById(BENGKEL)?.position;

  switch (m.b) {
    case "servis":
      return dekat(spot, bengkel as Titik) ? bayar(kosServis(v), [100, t]) : gagal("jauh");
    case "tampal":
      if (!dekat(spot, bengkel as Titik)) return gagal("jauh");
      return bolehTumpang(v, rekod.money) ? bayar(0, [KEADAAN_TUMPANG, t]) : gagal("belum-perlu");
    case "isi": {
      const ke = Math.min(1, Math.max(t, m.ke ?? 1));
      const tempat = model.energy === "elektrik" ? CHARGE_STATIONS.filter((s) => s.kind === "cas") : FUEL_STATIONS;
      if (model.energy === "manusia" || ke <= t) return gagal("belum-perlu");
      if (!tempat.some((s) => dekat(spot, s.position))) return gagal("jauh");
      return bayar(sen(refillCost(model, muatan * t, muatan * ke)), [k, bulat(ke)]);
    }
    case "tukar":
      if (model.energy !== "elektrik" || t >= 1) return gagal("belum-perlu");
      if (!CHARGE_STATIONS.some((s) => s.kind === "tukar" && dekat(spot, s.position))) return gagal("jauh");
      return bayar(swapCost(muatan * t, muatan), [k, 1]);
    case "petrol": {
      const hantaran = hantarPetrol(v, rekod.money);
      if (!hantaran || t > TENAGA_HABIS) return gagal("belum-perlu");
      return bayar(hantaran.kos, [k, bulat(Math.min(1, t + hantaran.liter / muatan))]);
    }
    case "tunda": {
      const kos = kosTunda(model.kind, rekod.money);
      if (k <= ROSAK) return bayar(kos, [k, t], bengkel);
      const stesen = spot && t <= TENAGA_HABIS && model.energy === "elektrik" && energyStationFor(model, spot);
      if (!stesen) return gagal("belum-perlu");
      const { x, z } = stesen.position;
      return bayar(kos, [k, rekod.money - kos < WANG_CAS ? Math.max(t, CAS_PERCUMA) : t], { x, z: z - 1 });
    }
  }
}

/**
 * Armada solo dan online ialah armada yang sama. `rev` bertambah setiap kali bilik mengubahnya; solo yang sudah melihat
 * `rev` itu ialah kebenaran terbaharu, dan solo yang belum melihatnya menerima nilai akaun.
 */
export function gabungHaus(
  akaun: { haus?: Haus; hausRev?: number },
  solo: { haus?: Haus; hausRev?: number; ganti?: boolean },
): { haus?: Haus; hausRev?: number } {
  const { haus, hausRev = 0 } = akaun;
  if (!solo.haus) return { ...(haus ? { haus } : {}), ...(hausRev ? { hausRev } : {}) };
  if (solo.ganti) return { haus: solo.haus, hausRev: 0 };
  const terbaharu = (solo.hausRev ?? 0) >= hausRev;
  return { haus: terbaharu ? { ...haus, ...solo.haus } : { ...solo.haus, ...haus }, hausRev };
}
