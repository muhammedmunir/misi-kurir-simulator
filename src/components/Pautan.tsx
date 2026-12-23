import { assetUrl } from "@/lib/asset-url";
import type { ReactNode } from "react";

/** Halaman polisi dibuka dalam tab baharu supaya permainan tidak ditinggalkan. */
export function Pautan({ ke, children }: { ke: "privasi" | "terma" | "kredit"; children: ReactNode }) {
  return (
    <a className="pautan" href={assetUrl(`${ke}.html`)} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}
