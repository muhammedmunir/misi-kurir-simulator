/** Kualiti automatik: rupa baharu turun setingkat apabila GPU tidak sempat, supaya permainan kekal lancar. */
export interface Aras {
  /** Nisbah resolusi lukisan dunia; HUD ialah DOM dan kekal tajam. */
  skala: number;
  bayang: number;
  /** Peta bayang dekat dan jauh dikemas kini setiap n bingkai. */
  bayangSetiap: number;
  jauhSetiap: number;
  cerminSetiap: number;
  rumput: number;
  pokok: number;
  ao: boolean;
  bloom: boolean;
  smaa: boolean;
}

export const ARAS: readonly Aras[] = [
  {
    skala: 1,
    bayang: 4096,
    bayangSetiap: 1,
    jauhSetiap: 4,
    cerminSetiap: 1,
    rumput: 1,
    pokok: 1,
    ao: true,
    bloom: true,
    smaa: true,
  },
  {
    skala: 0.85,
    bayang: 2048,
    bayangSetiap: 1,
    jauhSetiap: 6,
    cerminSetiap: 2,
    rumput: 0.75,
    pokok: 0.85,
    ao: true,
    bloom: true,
    smaa: true,
  },
  {
    skala: 0.72,
    bayang: 2048,
    bayangSetiap: 2,
    jauhSetiap: 10,
    cerminSetiap: 2,
    rumput: 0.5,
    pokok: 0.65,
    ao: false,
    bloom: true,
    smaa: true,
  },
  {
    skala: 0.62,
    bayang: 1024,
    bayangSetiap: 2,
    jauhSetiap: 16,
    cerminSetiap: 3,
    rumput: 0.3,
    pokok: 0.45,
    ao: false,
    bloom: false,
    smaa: true,
  },
];

/** Had nisbah piksel kanvas. Skrin telefon padat (2.75 hingga 3.5), jadi 1.5 kelihatan kabur. */
export const NISBAH_KANVAS = { komputer: 1.5, telefon: 2, telefonJimat: 1 } as const;

/**
 * Beban telefon datang daripada segi tiga dan bayang, bukan piksel. Kerana itu setiap aras mengurangkan rumput, pokok
 * dan bayang dahulu; ketajaman hanya dikorbankan pada aras terakhir.
 */
export const ARAS_TELEFON: readonly Aras[] = (
  [
    [1, 2048, 2, 10, 3, 0.4, 0.6, true],
    [0.94, 1024, 2, 16, 4, 0.28, 0.45, true],
    [0.9, 1024, 3, 24, 6, 0.18, 0.34, false],
    [0.68, 1024, 4, 40, 8, 0.08, 0.24, false],
  ] as const
).map(([skala, bayang, bayangSetiap, jauhSetiap, cerminSetiap, rumput, pokok, bloom]) => ({
  skala,
  bayang,
  bayangSetiap,
  jauhSetiap,
  cerminSetiap,
  rumput,
  pokok,
  ao: false,
  bloom,
  smaa: bloom,
}));

/** Grafik terbina bermula rendah; menunggu ukuran bermakna beberapa saat pertama tersentak. */
export function arasMula(pelukis: string): number {
  if (/NVIDIA|GeForce|Radeon(?:\(TM\))? (?:RX|Pro)|Arc|Apple M/i.test(pelukis)) return 0;
  return /AMD|Radeon|Intel|Adreno|Mali|Immortalis|Xclipse|Apple GPU|PowerVR/i.test(pelukis) ? 2 : 0;
}

/** Julat aras bagi pilihan "Kualiti grafik"; "medium" ialah Automatik. */
export const JULAT = { low: [2, 3], medium: [0, 3], high: [0, 1] } as const;

const TETINGKAP = 40;
/**
 * Purata, bukan median: pada skrin 60 Hz GPU yang mengambil 20 ms memberi bingkai 16.7 dan 33.3 ms berselang-seli,
 * dan mediannya kekal 16.7 walaupun gerakan jelas tersentak.
 */
const LAMBAT = 18.2;
/** Telefon: 45 FPS dengan gambar tajam lebih baik daripada mengejar 60 FPS dengan gambar kabur. */
export const HAD_TELEFON = { lambat: 22.5, lapang: 18.5 } as const;
/** Skrin 60 Hz memberi 16.7 ms walaupun GPU lapang, jadi naik hanya dicuba sekali-sekala. */
const LAPANG = 17.2;
/** Bingkai terlambat yang diabaikan dalam setiap tetingkap: muatan sekali-sekala, bukan GPU yang sesak. */
const ABAI = 3;
const SELANG_CUBA = 25_000;
/** Di bawah 30 FPS pada aras paling ringan selama kira-kira 15 saat: peranti ini perlu rupa ringan. */
const TERLALU_LAMBAT = 34;
const TETINGKAP_GAGAL = 11;

export class PengawalMutu {
  private readonly sampel: number[] = [];
  private lambat = 0;
  private lapangSejak = Number.NaN;
  private dinaikkan = Number.NEGATIVE_INFINITY;
  /** Aras terbaik yang belum terbukti terlalu berat. */
  private siling = 0;

  private gagal = 0;
  /** Aras paling ringan pun tidak lancar. */
  get perluRingan(): boolean {
    return this.gagal >= TETINGKAP_GAGAL;
  }

  private julat: readonly [number, number] = JULAT.medium;

  constructor(
    public aras: number,
    private readonly had: { lambat: number; lapang: number } = { lambat: LAMBAT, lapang: LAPANG },
  ) {}

  /** Pilihan pemain mengehadkan julat; pulangkan true apabila aras berubah. */
  hadkan(julat: readonly [number, number]): boolean {
    if (julat === this.julat) return false;
    this.julat = julat;
    this.siling = julat[0];
    const aras = Math.min(julat[1], Math.max(julat[0], this.aras));
    const berubah = aras !== this.aras;
    this.aras = aras;
    return berubah;
  }

  /** `ms` ialah masa bingkai sebenar; pulangkan true apabila aras berubah. */
  kemas(ms: number, kini: number): boolean {
    // Tab tersembunyi dan muatan sekali-sekala bukan ukuran GPU.
    if (ms > 250) {
      this.sampel.length = 0;
      return false;
    }
    if (this.sampel.push(ms) < TETINGKAP) return false;
    const biasa = this.sampel.sort((a, b) => a - b).slice(0, -ABAI);
    const purata = biasa.reduce((a, b) => a + b) / biasa.length;
    this.sampel.length = 0;
    this.gagal = purata > TERLALU_LAMBAT && this.aras === ARAS.length - 1 ? this.gagal + 1 : 0;
    if (purata > this.had.lambat) {
      this.lapangSejak = Number.NaN;
      if (++this.lambat < 2 || this.aras >= this.julat[1]) return false;
      this.lambat = 0;
      if (kini - this.dinaikkan < 15_000) this.siling = this.aras + 1;
      this.aras++;
      return true;
    }
    this.lambat = 0;
    if (purata > this.had.lapang) this.lapangSejak = Number.NaN;
    else if (Number.isNaN(this.lapangSejak)) this.lapangSejak = kini;
    else if (this.aras > this.siling && kini - this.lapangSejak > SELANG_CUBA) {
      this.lapangSejak = Number.NaN;
      this.dinaikkan = kini;
      this.aras--;
      return true;
    }
    return false;
  }
}
