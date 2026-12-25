/** Tindakan perniagaan pemain (Pelan 063): ambil dan lepaskan kurier, buka cawangan, kira hasil sehari. Solo sahaja. */
import { keSen } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { nomborTahap } from "@/warehouse/naik-gudang";
import { START_MINUTES } from "@/world/daytime";
import { TUTUP } from "@/world/waktu-kerja";
import { ciriCawangan, kunciCiri } from "./ciri";
import { CAWANGAN, type HasilKurier, type Pasukan, YURAN_AMBIL, calonOleh, kiraHari, tempatKurier } from "./pasukan";

const KOSONG: Pasukan = { kurier: [], cawangan: 0 };
const game = useGameStateStore.getState;
export const pasukanKini = (): Pasukan => game().career.pasukan ?? KOSONG;

function simpan(pasukan: Pasukan) {
  useGameStateStore.setState((s) => ({
    career: { ...s.career, pasukan },
    vehicleSaveRevision: s.vehicleSaveRevision + 1,
  }));
}

const dimiliki = (id: string) => game().vehicles.some((v) => v.id === id && v.owned);

export function ambilKurier(id: string, kenderaan: string): boolean {
  const p = pasukanKini();
  const { player, career, worldMinutes } = game();
  if (!player || kunciCiri(player, "kurier") || !calonOleh(id) || !dimiliki(kenderaan)) return false;
  if (p.kurier.length >= tempatKurier(nomborTahap(player), p.cawangan)) return false;
  if (p.kurier.some((k) => k.id === id || k.kenderaan === kenderaan)) return false;
  if (!game().spendMoney(YURAN_AMBIL)) return false;
  // Diambil selepas tengah malam: hari kerja yang bermula pukul 8 nanti sudah dikira.
  const sejak = Math.max(0, worldMinutes < START_MINUTES ? career.day - 1 : career.day);
  simpan({ ...p, kurier: [...p.kurier, { id, kenderaan, sejak }] });
  return true;
}

export function tukarKenderaanKurier(id: string, kenderaan: string): boolean {
  const p = pasukanKini();
  if (!dimiliki(kenderaan) || p.kurier.some((k) => k.id !== id && k.kenderaan === kenderaan)) return false;
  simpan({ ...p, kurier: p.kurier.map((k) => (k.id === id ? { ...k, kenderaan } : k)) });
  return true;
}

export function lepasKurier(id: string): void {
  const p = pasukanKini();
  simpan({ ...p, kurier: p.kurier.filter((k) => k.id !== id) });
}

/** Cawangan dibuka mengikut turutan, selepas gudang utama dinaik taraf sepenuhnya. */
export function bukaCawangan(): boolean {
  const p = pasukanKini();
  const seterusnya = CAWANGAN[p.cawangan];
  if (!seterusnya || kunciCiri(game().player, ciriCawangan(p.cawangan)) || nomborTahap(game().player) < 3) return false;
  if (!game().spendMoney(seterusnya.harga)) return false;
  simpan({ ...p, cawangan: p.cawangan + 1 });
  return true;
}

/** Hasil hari kerja yang baru tamat; `null` jika tiada kurier atau sudah dikira. */
export function kiraPasukan(): HasilKurier[] | null {
  const { career, worldMinutes, vehicles, activeVehicleId, player } = game();
  const p = career.pasukan;
  const hari = worldMinutes >= TUTUP ? career.day : career.day - 1;
  if (!player || !p?.kurier.length || hari < 0 || (p.dikira ?? -1) >= hari) return null;
  const { hasil, susut, jumlah } = kiraHari(p, hari, vehicles, activeVehicleId);
  useGameStateStore.setState((s) => ({
    career: { ...s.career, pasukan: { ...p, dikira: hari } },
    player: s.player && { ...s.player, money: Math.max(0, keSen(s.player.money + jumlah)) },
    vehicles: s.vehicles.map((v) => (susut[v.id] ? { ...v, condition: Math.max(5, v.condition - susut[v.id]) } : v)),
    vehicleSaveRevision: s.vehicleSaveRevision + 1,
  }));
  return hasil.length ? hasil : null;
}
