import { MAX_ROOM_PLAYERS } from "@/online/protocol";

/** Tempat yang ditempah oleh pemain yang sedang menyambung dilepaskan selepas masa ini. */
export const TEMPAHAN_MS = 15_000;
/** Bilik yang tidak melapor selepas masa ini dianggap mati. Bilik berpenghuni melapor pada setiap perubahan ahli. */
export const SENYAP_MS = 6 * 60 * 60 * 1000;

export type RingkasanAwam = { bilik: number; pemain: number };
export type BilikAwam = { code: string; pemain: number; lapor: number; tempahan: number[] };

/** Direktori bilik awam (Pelan O4): isi bilik yang paling ramai dahulu supaya pemain bertemu. */
export class SenaraiAwam {
  constructor(private bilik: BilikAwam[] = []) {}

  snapshot(): BilikAwam[] {
    return this.bilik.map((b) => ({ ...b, tempahan: [...b.tempahan] }));
  }

  private kemas(now: number) {
    this.bilik = this.bilik
      .filter((b) => now - b.lapor < SENYAP_MS)
      .map((b) => ({ ...b, tempahan: b.tempahan.filter((t) => t > now) }));
  }

  /** Kod bilik yang masih ada tempat, atau `null` apabila bilik baharu diperlukan. */
  pilih(now: number, kecuali?: string): string | null {
    this.kemas(now);
    let terbaik: BilikAwam | undefined;
    for (const b of this.bilik) {
      const isi = b.pemain + b.tempahan.length;
      if (b.code === kecuali || isi >= MAX_ROOM_PLAYERS) continue;
      if (!terbaik || isi > terbaik.pemain + terbaik.tempahan.length) terbaik = b;
    }
    terbaik?.tempahan.push(now + TEMPAHAN_MS);
    return terbaik?.code ?? null;
  }

  tambah(code: string, now: number) {
    this.bilik.push({ code, pemain: 0, lapor: now, tempahan: [now + TEMPAHAN_MS] });
  }

  lapor(code: string, pemain: number, now: number) {
    const b = this.bilik.find((x) => x.code === code);
    if (!b) return;
    if (pemain > b.pemain) b.tempahan.splice(0, pemain - b.pemain);
    b.pemain = pemain;
    b.lapor = now;
  }

  ringkas(now: number): RingkasanAwam {
    this.kemas(now);
    const berpenghuni = this.bilik.filter((b) => b.pemain > 0);
    return { bilik: berpenghuni.length, pemain: berpenghuni.reduce((n, b) => n + b.pemain, 0) };
  }

  buang(code: string) {
    this.bilik = this.bilik.filter((b) => b.code !== code);
  }
}
