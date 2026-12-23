/** Kad kehadiran: satu cop bagi setiap hari sebenar pemain datang bekerja. Hari yang terlepas tidak memadam cop. */

export interface Hadir {
  /** Nombor hari sebenar cop terakhir, ikut waktu peranti. */
  hari: number;
  cop: number;
}

/** Ringgit bagi setiap cop dalam satu kad tujuh hari. */
export const UPAH_HADIR = [10, 15, 20, 25, 30, 40, 80] as const;

export function hariSebenar(kini = new Date()): number {
  return Math.floor((kini.getTime() / 60_000 - kini.getTimezoneOffset()) / 1440);
}

/** Cop yang menunggu hari ini, atau `null` jika sudah diambil. `ke` bermula dari 0 dalam kad semasa. */
export function copMenunggu(h: Hadir | undefined, hari: number): { ke: number; upah: number; hadir: Hadir } | null {
  if (h && hari <= h.hari) return null;
  const cop = h?.cop ?? 0;
  const ke = cop % UPAH_HADIR.length;
  return { ke, upah: UPAH_HADIR[ke], hadir: { hari, cop: cop + 1 } };
}

/** Cop yang sudah terkumpul pada kad semasa; kad penuh kekal dipaparkan sehingga cop seterusnya. */
export const copKad = (h: Hadir | undefined): number => (h?.cop ? ((h.cop - 1) % UPAH_HADIR.length) + 1 : 0);

export function sahHadir(v: unknown): Hadir | undefined {
  const h = v as Hadir | null | undefined;
  return Number.isSafeInteger(h?.hari) && Number.isSafeInteger(h?.cop) && (h as Hadir).cop >= 0
    ? { hari: (h as Hadir).hari, cop: (h as Hadir).cop }
    : undefined;
}
