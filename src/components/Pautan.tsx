import { assetUrl } from "@/lib/asset-url";
import { INGGERIS } from "@/lib/bahasa";
import { PORTAL } from "@/lib/portal";
import { alamatSokongan } from "@/lib/sokongan";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import type { ReactNode } from "react";

/** Halaman polisi dibuka dalam tab baharu supaya permainan tidak ditinggalkan. */
export function Pautan({ ke, children }: { ke: "privasi" | "terma" | "kredit"; children: ReactNode }) {
  return (
    <a
      className="pautan"
      href={assetUrl(`${ke}${INGGERIS && !PORTAL ? "-en" : ""}.html`)}
      target="_blank"
      rel="noreferrer noopener"
    >
      {children}
    </a>
  );
}

/**
 * Membuka skrin sokongan; tidak dipaparkan sehingga pemilik menetapkan alamatnya.
 * `ringkas` untuk kaki menu: label penuh turun ke baris kedua dan menolak nombor versi keluar dari skrin telefon.
 */
export function PautanSokongan({ ringkas = false }: { ringkas?: boolean }) {
  const navigate = useSceneStore((s) => s.navigate);
  if (!alamatSokongan()) return null;
  return (
    <button
      type="button"
      className="pautan pautan--sokong"
      aria-label={ringkas ? "Sokong permainan ini" : undefined}
      onClick={() => navigate(Scene.SOKONG)}
    >
      {ringkas ? "Sokong" : "Sokong permainan ini"}
    </button>
  );
}
