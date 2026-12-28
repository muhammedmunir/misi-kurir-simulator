/** Warna penampilan kurier; rupa realistik dan rupa ringan memakai nilai yang sama. */
import type { Gaya } from "@/data/courier-look";

export const WARNA_KULIT: Record<Gaya["kulit"], number> = {
  cerah: 0xd9a583,
  langsat: 0xcb9468,
  sawo: 0xb27c51,
  coklat: 0x8d5a38,
  gelap: 0x6b4229,
  hitam: 0x4a2c1d,
};

const RAMBUT = { hitam: 0x1b1614, perang: 0x3a2519, coklat: 0x5f3d24, kelabu: 0x8b8781 };
const TUDUNG = { biru: 0x1d2f4f, krim: 0xc9b79c, merah: 0x8c2f3c, hitam: 0x1c1b1e, hijau: 0x2f5a4c, ungu: 0x6b4a72 };

export const warnaRambut = ({ rambut, warna }: Pick<Gaya, "rambut" | "warna">): number =>
  (rambut === "tudung" ? TUDUNG : (RAMBUT as Record<string, number>))[warna as keyof typeof TUDUNG];
