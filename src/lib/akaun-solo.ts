/** Sisi solo bagi satu akaun: kira laporan daripada pemain, dan serapkan jawapan pelayan. Fungsi tulen. */
import type { LaporanSolo } from "@/bersama/akaun";
import { type Haus, hausDaripada, hausSah, pakaiHaus } from "@/bersama/haus";
import { jumlahXP, tahapDaripada } from "@/career/tahap";
import type { Player, Vehicle } from "@/types/game";
import { tambahMilik } from "@/vehicles/garage";

export type Jawapan = { money: number; xp: number; vehicles: string[]; haus?: Haus; hausRev?: number };

/** Nilai akaun dipakai hanya apabila bilik mengubahnya sejak laporan ini. Servis yang dibuat semasa menunggu tidak hilang. */
function serapHaus(vehicles: Vehicle[], dihantar: LaporanSolo, { haus = {}, hausRev = 0 }: Jawapan): Vehicle[] {
  if (hausRev <= (dihantar.hausRev ?? 0)) return vehicles;
  return vehicles.map((v) => {
    const baharu = haus[v.id];
    if (!v.owned || !hausSah(baharu)) return v;
    const [k, t] = dihantar.haus?.[v.id] ?? [100, 1];
    const [kini, tenaga] = hausDaripada(v);
    return pakaiHaus(v, [kini > k ? kini : baharu[0], tenaga > t ? tenaga : baharu[1]]);
  });
}

export function laporan(player: Player, vehicles: readonly Vehicle[], salasilah: string): LaporanSolo {
  const xp = jumlahXP(player);
  const { wang = 0, xp: larasXp = 0, haus: hausRev = 0 } = player.akaun ?? {};
  const milik = vehicles.filter((v) => v.owned);
  return {
    salasilah,
    wang: player.money,
    xp,
    bersihWang: player.money - wang,
    bersihXp: xp - larasXp,
    serahan: player.successfulDeliveries,
    hasil: player.hasilSerahan ?? 0,
    kenderaan: milik.map((v) => v.id),
    haus: Object.fromEntries(milik.map((v) => [v.id, hausDaripada(v)])),
    hausRev,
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
        ...(jawapan.hausRev ? { haus: jawapan.hausRev } : {}),
      },
    },
    vehicles: serapHaus(tambahMilik(vehicles, jawapan.vehicles), dihantar, jawapan),
  };
}
