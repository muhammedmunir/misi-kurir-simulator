/** Sisi solo bagi satu akaun: kira laporan daripada pemain, dan serapkan jawapan pelayan. Fungsi tulen. */
import type { LaporanSolo } from "@/bersama/akaun";
import type { Player, Vehicle } from "@/types/game";
import { tambahMilik } from "@/vehicles/garage";

export type Jawapan = { money: number; xp: number; vehicles: string[] };

/** XP terkumpul sejak tahap 1; kos tahap sama seperti dalam stor permainan dan pelayan. */
export function jumlahXP({ level, xp }: Pick<Player, "level" | "xp">): number {
  let jumlah = xp;
  let kos = 100;
  for (let i = 1; i < level; i++) {
    jumlah += kos;
    kos = Math.floor(kos * 1.3);
  }
  return jumlah;
}

export function tahapDaripada(jumlah: number): Pick<Player, "level" | "xp" | "xpToNext"> {
  let xp = jumlah;
  let level = 1;
  let xpToNext = 100;
  while (xp >= xpToNext) {
    xp -= xpToNext;
    xpToNext = Math.floor(xpToNext * 1.3);
    level++;
  }
  return { level, xp, xpToNext };
}

export function laporan(player: Player, vehicles: readonly Vehicle[], salasilah: string): LaporanSolo {
  const xp = jumlahXP(player);
  const { wang = 0, xp: larasXp = 0 } = player.akaun ?? {};
  return {
    salasilah,
    wang: player.money,
    xp,
    bersihWang: player.money - wang,
    bersihXp: xp - larasXp,
    serahan: player.successfulDeliveries,
    hasil: player.hasilSerahan ?? 0,
    kenderaan: vehicles.filter((v) => v.owned).map((v) => v.id),
  };
}

/** Pemain mungkin terus mendapat atau membelanjakan wang semasa menunggu, jadi hanya bezanya dilaraskan. */
export function serap(player: Player, vehicles: readonly Vehicle[], dihantar: LaporanSolo, jawapan: Jawapan) {
  // Baki berpecahan sen berbeza sedikit selepas dikira dalam titik apung.
  const bezaWang = Math.round((jawapan.money - dihantar.wang) * 100) / 100;
  const bezaXp = jawapan.xp - dihantar.xp;
  const wang = Math.max(0, player.money + bezaWang);
  return {
    player: {
      ...player,
      ...(bezaXp === 0 ? {} : tahapDaripada(Math.max(0, jumlahXP(player) + bezaXp))),
      money: wang,
      akaun: {
        salasilah: dihantar.salasilah,
        wang: (player.akaun?.wang ?? 0) + wang - player.money,
        xp: (player.akaun?.xp ?? 0) + bezaXp,
      },
    },
    vehicles: tambahMilik(vehicles, jawapan.vehicles),
  };
}
