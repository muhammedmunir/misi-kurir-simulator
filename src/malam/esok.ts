/** Satu perkara yang menunggu pemain esok. Fakta sahaja: tiada had masa dan tiada hukuman jika pemain tidak datang. */
import type { Career } from "@/career/missions";
import { type KeadaanSasaran, bakiSasaran, sasaranKini } from "@/career/sasaran";
import { BUKA_BAB, mesejMenunggu } from "@/cerita/cerita";
import { PREMISES, namaPenerima } from "@/world/premises";

type Kerjaya = Pick<Career, "langganan" | "cerita">;

/** Penghuni yang ceritanya terbuka pada kunjungan berikutnya. */
function hampirBercerita({ langganan = {}, cerita = {} }: Kerjaya): string | undefined {
  return Object.keys(PREMISES).find((id) => BUKA_BAB[cerita[id] ?? 0] === (langganan[id] ?? 0) + 1);
}

export function untukEsok(kerjaya: Kerjaya, keadaan: KeadaanSasaran): string | null {
  const [mesej] = mesejMenunggu(kerjaya.langganan, kerjaya.cerita);
  if (mesej) return `${mesej.nama} menunggu balasan mesej anda.`;
  const sasaran = sasaranKini(keadaan);
  const baki = sasaran ? bakiSasaran(sasaran, keadaan.player) : [];
  if (sasaran && baki.length === 0) return `${sasaran.penuh} sudah mampu dibeli.`;
  const jiran = hampirBercerita(kerjaya);
  if (jiran) return `Satu kunjungan lagi, dan ${namaPenerima(jiran)} ada cerita untuk anda.`;
  return sasaran && `${sasaran.penuh}: ${baki.join(" · ")}.`;
}
