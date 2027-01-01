/** Penerangan sekali sahaja, dipaparkan apabila ciri itu benar-benar relevan kepada pemain. */
export interface Situasi {
  /** Baru tamat tutorial: kenderaan pertama untuk dikejar. */
  mula?: { nama: string; harga: string } | null;
  /** Beberapa penghantaran pertama. */
  baharu?: boolean;
  ekspres: boolean;
  jenis: string | undefined;
  tenagaRendah: boolean;
  elektrik: boolean;
  /** Naik taraf paling murah yang mampu dibeli untuk kenderaan semasa. */
  naik: string | null;
  perluServis: boolean;
  /** Sudah terlanggar sesuatu semasa menghantar. */
  terlanggar?: boolean;
  /** Membawa parsel mudah pecah yang belum rosak. */
  mudahPecah?: boolean;
  /** Tahap gudang semasa. */
  gudang: number;
  /** Naik taraf gudang seterusnya, apabila wang mencukupi. */
  naikGudang: { nama: string; harga: string } | null;
  mampu: { nama: string; harga: string } | null;
}

export type IdPetua =
  | "mula"
  | "peta"
  | "cara"
  | "ekspres"
  | "tenaga"
  | "van"
  | "lori"
  | "beli"
  | "naik"
  | "servis"
  | "langgar"
  | "pecah"
  | "gudang"
  | "gudang-1"
  | "gudang-2"
  | "gudang-3";

const SEMUA: readonly [IdPetua, (s: Situasi) => string | null][] = [
  [
    "servis",
    (s) => (s.perluServis ? "Kenderaan anda sudah haus dan semakin perlahan. Servis di Bengkel Motor Raju." : null),
  ],
  [
    "langgar",
    (s) =>
      s.terlanggar
        ? "Hentaman merosakkan kenderaan, dan melanggar orang mengurangkan reputasi. Tekan brek awal sebelum simpang."
        : null,
  ],
  [
    "pecah",
    (s) => (s.mudahPecah ? "Anda membawa parsel mudah pecah. Jika anda terjatuh, bayarannya tinggal separuh." : null),
  ],
  [
    "tenaga",
    (s) =>
      s.tenagaRendah
        ? s.elektrik
          ? "Bateri hampir habis. Cas di stesen cas, atau tukar bateri jika anda terburu-buru. Stesen bertanda pada peta."
          : "Minyak hampir habis. Berhenti di pam Stesen Minyak Bandar. Stesen bertanda pada peta."
        : null,
  ],
  [
    "mula",
    (s) =>
      s.mula
        ? `Ambil dua atau tiga parsel sekali jalan. Cukup ${s.mula.harga}, beli ${s.mula.nama} daripada Kak Lina.`
        : null,
  ],
  ["peta", (s) => (s.baharu ? "Buka peta kecil untuk melihat stesen, bengkel dan kedai di seluruh bandar." : null)],
  ["cara", (s) => (s.baharu ? "Terlupa sesuatu? Buka menu, Tetapan, kemudian Cara bermain." : null)],
  [
    "van",
    (s) =>
      s.jenis === "van"
        ? "Van membawa kotak pukal, satu kotak setiap kali angkat. Selepas 9 malam, van boleh menghantar ke kilang dengan bayaran +50%."
        : null,
  ],
  [
    "lori",
    (s) =>
      s.jenis === "lori" ? "Lori membawa palet ke kawasan kilang. Berhenti di dok, kemudian punggah dari lori." : null,
  ],
  [
    "ekspres",
    (s) =>
      s.ekspres
        ? "Parsel ekspres kini terbuka. Bayarannya 1.5 kali ganda, tetapi mesti sampai sebelum masa tamat."
        : null,
  ],
  [
    "gudang-3",
    (s) =>
      s.gudang >= 3
        ? "Penyisih automatik siap. Parsel sudah diimbas apabila sampai ke meja, dan pekerja memuat palet ke dalam lori."
        : null,
  ],
  [
    "gudang-2",
    (s) =>
      s.gudang === 2
        ? "Kaunter ekspres siap. Dua pekerja memuat lebih cepat, dan parsel ekspres lebih kerap tiba."
        : null,
  ],
  [
    "gudang-1",
    (s) =>
      s.gudang === 1
        ? "Gudang anda kini ada pekerja. Letak kereta atau van di petak bertanda, pilih parsel, kemudian tekan Bertolak."
        : null,
  ],
  [
    "gudang",
    (s) =>
      s.naikGudang
        ? `Wang anda cukup untuk ${s.naikGudang.nama} (${s.naikGudang.harga}). Jumpa Abang Din di dalam gudang.`
        : null,
  ],
  [
    "naik",
    (s) =>
      s.naik
        ? `Wang anda cukup untuk naik taraf dari ${s.naik}. Bawa kenderaan ke Bengkel Motor Raju, ikon sepana pada peta.`
        : null,
  ],
  [
    "beli",
    (s) =>
      s.mampu
        ? `Wang anda cukup untuk membeli ${s.mampu.nama} (${s.mampu.harga}). Jumpa Kak Lina di halaman gudang.`
        : null,
  ],
];

export function petuaSeterusnya(s: Situasi, sudah: readonly string[]): { id: IdPetua; teks: string } | null {
  for (const [id, f] of SEMUA) {
    if (sudah.includes(id)) continue;
    const teks = f(s);
    if (teks) return { id, teks };
  }
  return null;
}
