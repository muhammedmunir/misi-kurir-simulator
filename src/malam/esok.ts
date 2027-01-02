/** Satu perkara yang menunggu pemain esok. Fakta sahaja: tiada had masa dan tiada hukuman jika pemain tidak datang. */
import { dibukaAntara } from "@/career/ciri";
import type { Career } from "@/career/missions";
import { type KeadaanSasaran, bakiSasaran, sasaranKini } from "@/career/sasaran";
import { BUKA_BAB, mesejMenunggu } from "@/cerita/cerita";
import type { Player } from "@/types/game";
import { PREMISES, namaPenerima } from "@/world/premises";

type Kerjaya = Pick<Career, "langganan" | "cerita">;

/** Penghuni yang ceritanya terbuka pada kunjungan berikutnya. */
function hampirBercerita({ langganan = {}, cerita = {} }: Kerjaya): string | undefined {
  return Object.keys(PREMISES).find((id) => BUKA_BAB[cerita[id] ?? 0] === (langganan[id] ?? 0) + 1);
}

type Keadaan = KeadaanSasaran & { player: Pick<Player, "xp" | "xpToNext"> };

export function untukEsok(kerjaya: Kerjaya, keadaan: Keadaan): string | null {
  const [mesej] = mesejMenunggu(kerjaya.langganan, kerjaya.cerita);
  if (mesej) return `${mesej.nama} menunggu balasan mesej anda.`;
  const sasaran = sasaranKini(keadaan);
  const baki = sasaran ? bakiSasaran(sasaran, keadaan.player) : [];
  if (sasaran && baki.length === 0) return `${sasaran.penuh} sudah mampu dibeli.`;
  const jiran = hampirBercerita(kerjaya);
  if (jiran) return `Satu kunjungan lagi, dan ${namaPenerima(jiran)} ada cerita untuk anda.`;
  const { level, xp, xpToNext } = keadaan.player;
  // Sasaran besar boleh berada beberapa level di hadapan; perkara yang terbuka esok lebih dekat.
  const [dibuka] = dibukaAntara(level, level + 1, keadaan.player);
  if (dibuka) return `${xpToNext - xp} XP lagi ke Lv.${level + 1}: ${dibuka}.`;
  return sasaran && `${sasaran.penuh}: ${baki.join(" · ")}.`;
}
