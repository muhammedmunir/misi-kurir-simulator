import { assetUrl } from "@/lib/asset-url";
import { alamatSokongan } from "@/lib/sokongan";
import type { ReactNode } from "react";

/** Halaman polisi dibuka dalam tab baharu supaya permainan tidak ditinggalkan. */
export function Pautan({ ke, children }: { ke: "privasi" | "terma" | "kredit"; children: ReactNode }) {
  return (
    <a className="pautan" href={assetUrl(`${ke}.html`)} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

/**
 * Sumbangan sukarela di halaman luar; tidak dipaparkan sehingga pemilik menetapkan alamatnya.
 * `ringkas` untuk kaki menu: label penuh turun ke baris kedua dan menolak nombor versi keluar dari skrin telefon.
 */
export function PautanSokongan({ ringkas = false }: { ringkas?: boolean }) {
  const alamat = alamatSokongan();
  if (!alamat) return null;
  return (
    <a
      className="pautan"
      href={alamat}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={ringkas ? "Sokong permainan ini" : undefined}
    >
      {ringkas ? "Sokong" : "Sokong permainan ini"}
    </a>
  );
}
