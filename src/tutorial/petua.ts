/** Penerangan sekali sahaja, dipaparkan apabila ciri itu benar-benar relevan kepada pemain. */
export interface Situasi {
  ekspres: boolean;
  jenis: string | undefined;
  tenagaRendah: boolean;
  elektrik: boolean;
  /** Naik taraf paling murah yang mampu dibeli untuk kenderaan semasa. */
  naik: string | null;
  perluServis: boolean;
  mampu: { nama: string; harga: string } | null;
}

export type IdPetua = "ekspres" | "tenaga" | "van" | "lori" | "beli" | "naik" | "servis";

const SEMUA: readonly [IdPetua, (s: Situasi) => string | null][] = [
  [
    "servis",
    (s) => (s.perluServis ? "Kenderaan anda sudah haus dan semakin perlahan. Servis di Bengkel Motor Raju." : null),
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
        ? `Wang anda cukup untuk membeli ${s.mampu.nama} (${s.mampu.harga}). Buka meja isihan dan pilih Pengedar.`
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
