/** Topi yang sedang dicuba di kedai. Dibaca setiap bingkai oleh kurier dan kamera, jadi ia bukan stor React. */
import type { JenisTopi } from "@/components/3d/jenis-topi";

export const cubaTopi = {
  /** Kod gaya; `null` apabila kedai topi tertutup. */
  gaya: null as string | null,
  jenis: "terbuka" as JenisTopi,
  /** Aras tengah topi dalam dunia (m), ditulis oleh kurier. */
  aras: 1.65,
};
