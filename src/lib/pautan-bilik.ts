import { modPenguji } from "@/dev/full-mode";
import { normaliseRoomCode } from "@/online/room-code";

/** Pautan jemputan yang membuka lobi dengan kod bilik sudah terisi. */
export function pautanBilik(kod: string, halaman: string = location.href): string {
  const url = new URL(import.meta.env.BASE_URL, halaman);
  url.searchParams.set("bilik", kod);
  return url.href;
}

export const pautanWhatsApp = (kod: string, halaman?: string): string =>
  `https://wa.me/?text=${encodeURIComponent(
    `Jom hantar parsel dengan saya dalam Misi Kurir. Kod bilik ${kod}: ${pautanBilik(kod, halaman)}`,
  )}`;

export function kodDaripadaPautan(carian: string = location.search): string | null {
  const kod = new URLSearchParams(carian).get("bilik");
  return kod && !modPenguji ? normaliseRoomCode(kod) : null;
}
