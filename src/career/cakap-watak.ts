import { PERLU_SERVIS } from "@/bengkel/naik-taraf";
/** Kata-kata Abang Din, Kak Lina dan Raju, mengikut keadaan kerjaya pemain. */
import { ROSAK } from "@/bengkel/rosak";
import { formatRinggit } from "@/lib/utils";
import type { Player } from "@/types/game";
import type { VehicleModel } from "@/vehicles/catalog";
import type { Sasaran } from "./sasaran";

export function nasihatDin(kini: { sasaran: Sasaran; baki: string[] } | null): string {
  if (!kini) return "Semua dah siap. Bandar ini kenal nama awak sekarang.";
  const { sasaran: s, baki } = kini;
  if (s.id === "legenda") return "Kenderaan ada, cawangan pun ada. Tinggal satu lagi: capai level 50.";
  const nama = s.penuh;
  if (baki.length)
    return `Kita kejar ${nama} dulu. ${s.sebab}. ${baki.some((b) => b.startsWith("Lv.")) ? "Setiap parsel menaikkan level awak." : "Level dah cukup, kumpul duit sikit lagi."}`;
  if (s.model) return `${nama} dah boleh dibeli. Jumpa Kak Lina di halaman depan.`;
  return `${nama} dah boleh dipasang. Tekan saja di bawah ini.`;
}

export function sapaanPenjual(m: VehicleModel, { level, money }: Pick<Player, "level" | "money">, milik: boolean) {
  if (milik) return "Semua kenderaan saya dah jadi milik awak. Nak tukar yang mana hari ini?";
  if (level < (m.minLevel ?? 1))
    return `${m.name} ini untuk kurier Lv.${m.minLevel}. Datang tengok bila-bila pun boleh.`;
  if (money < m.price) return `${m.name} ini tunggu awak. Kurang ${formatRinggit(m.price - money)} saja lagi.`;
  return `Duit awak dah cukup untuk ${m.name}. Nak bawa hari ini?`;
}

export function sapaanRaju(keadaan: number, ada: boolean): string {
  if (!ada) return "Bawa kenderaan awak ke hadapan bengkel. Saya servis dan naik taraf di sini.";
  if (keadaan <= ROSAK) return "Enjin dah mengalah ni. Tinggalkan pada saya.";
  if (keadaan < PERLU_SERVIS) return "Bunyinya dah lain. Elok servis dulu sebelum jalan jauh.";
  return "Keadaannya baik. Kalau nak lebih laju atau muat lebih banyak, saya boleh buat.";
}
