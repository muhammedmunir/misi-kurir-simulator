/** Penerangan sekali sahaja, dipaparkan apabila ciri itu benar-benar relevan kepada pemain. */
export interface Situasi {
  ekspres: boolean;
  jenis: string | undefined;
  tenagaRendah: boolean;
  elektrik: boolean;
  mampu: { nama: string; harga: string } | null;
}

export type IdPetua = "ekspres" | "tenaga" | "van" | "lori" | "beli";

const SEMUA: readonly [IdPetua, (s: Situasi) => string | null][] = [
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
      s.jenis === "van" ? "Van boleh membawa kotak pukal. Kotak ini besar, jadi angkat satu kotak setiap kali." : null,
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
