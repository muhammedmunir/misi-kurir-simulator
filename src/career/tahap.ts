/**
 * Satu lengkung level untuk solo, bilik dan pelayan.
 *
 * Kos naik 30% setiap level hingga Lv.15, kemudian 350 XP setiap level. Jumlah XP bagi mana-mana level tidak pernah
 * melebihi lengkung sebelum 0.23.0, jadi tiada pemain turun level.
 */
export const LEVEL_MAKS = 50;
const LEVEL_LENGKUNG = 15;
const TAMBAH_KOS = 350;

const kosLama = (level: number): number => {
  let kos = 100;
  for (let i = 1; i < level; i++) kos = Math.floor(kos * 1.3);
  return kos;
};
const KOS = Array.from({ length: LEVEL_MAKS }, (_, i) =>
  i < LEVEL_LENGKUNG ? kosLama(i + 1) : kosLama(LEVEL_LENGKUNG) + TAMBAH_KOS * (i + 1 - LEVEL_LENGKUNG),
);

/** XP dari `level` ke level seterusnya. */
export const kosLevel = (level: number): number => KOS[Math.min(LEVEL_MAKS, Math.max(1, level)) - 1];

/** Hadiah wang apabila sampai ke `level`. */
export const hadiahLevel = (level: number): number => 20 * level;

type Kemajuan = { level: number; xp: number; xpToNext: number };

/** Pada level tertinggi, XP terus terkumpul tanpa menaikkan level. */
export function naikXP({ level, xp }: Pick<Kemajuan, "level" | "xp">, tambah: number): Kemajuan & { hadiah: number } {
  let baki = xp + tambah;
  let kini = level;
  let hadiah = 0;
  while (kini < LEVEL_MAKS && baki >= kosLevel(kini)) {
    baki -= kosLevel(kini);
    kini++;
    hadiah += hadiahLevel(kini);
  }
  return { level: kini, xp: baki, xpToNext: kosLevel(kini), hadiah };
}

/** XP terkumpul sejak Lv.1. */
export function jumlahXP({ level, xp }: Pick<Kemajuan, "level" | "xp">): number {
  let jumlah = xp;
  for (let i = 1; i < level; i++) jumlah += kosLevel(i);
  return jumlah;
}

export function tahapDaripada(jumlah: number): Kemajuan {
  const { level, xp, xpToNext } = naikXP({ level: 1, xp: 0 }, jumlah);
  return { level, xp, xpToNext };
}

/** Hadiah bagi level yang dilepasi apabila jumlah XP naik daripada `dari` kepada `ke`. */
export function hadiahAntara(dari: number, ke: number): number {
  let jumlah = 0;
  for (let l = tahapDaripada(dari).level + 1; l <= tahapDaripada(ke).level; l++) jumlah += hadiahLevel(l);
  return jumlah;
}

/** Simpanan sebelum 0.23.0 mengira level di atas 15 dengan kos yang lebih tinggi; jumlah XP-nya dikekalkan. */
export function tukarLengkung<T extends Kemajuan>(pemain: T): T {
  const { level, xp, xpToNext } = pemain;
  if (level > LEVEL_MAKS || xpToNext === kosLevel(level)) return pemain;
  if (level <= LEVEL_LENGKUNG || xpToNext !== kosLama(level)) return { ...pemain, xpToNext: kosLevel(level) };
  let jumlah = xp;
  for (let i = 1; i < level; i++) jumlah += kosLama(i);
  return { ...pemain, ...tahapDaripada(jumlah) };
}
