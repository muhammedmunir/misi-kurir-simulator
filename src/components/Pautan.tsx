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

/** Sumbangan sukarela di halaman luar; tidak dipaparkan sehingga pemilik menetapkan alamatnya. */
export function PautanSokongan() {
  const alamat = alamatSokongan();
  if (!alamat) return null;
  return (
    <a className="pautan" href={alamat} target="_blank" rel="noreferrer noopener">
      Sokong permainan ini
    </a>
  );
}
