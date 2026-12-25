/** Langkah semasa dikongsi oleh kad, butang sentuh, jejak di tanah dan Abang Din dalam dunia. */
import { playerState } from "@/components/3d/PlayerController";
import { dalamGudang } from "@/components/3d/player/colliders";
import { getWorldState } from "@/components/3d/player/world-state";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import type { Titik } from "@/navigation/laluan";
import { laluanSemasa, pintuMasuk, sasaranNav } from "@/navigation/laluan-semasa";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { create } from "zustand";
import type { Langkah } from "./langkah";

export const usePanduan = create<{
  langkah: Langkah | null;
  /** Pemain tersangkut: cara membuatnya disebut. */
  bantu: boolean;
  /** Abang Din sedang bercakap. */
  cakap: boolean;
}>(() => ({ langkah: null, bantu: false, cakap: false }));

/** Belon kata. Abang Din meletakkannya di atas kepalanya setiap bingkai; jika dia tidak kelihatan, ia duduk di tepi. */
export const belon: { el: HTMLElement | null } = { el: null };

const AMBANG = { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z - WAREHOUSE.depth / 2 };
/** Pemandu Malaysia di lorong kiri; garis tengah jalan akan membawa mereka ke arah trafik. */
const LORONG = 2.6;

/** Titik dunia bagi langkah ini, untuk penanda yang melantun. */
export function titikSasaran(l: Langkah | null): Titik | null {
  if (l?.sasaran === "meja") return DELIVERY_ZONES[0].position;
  if (l?.sasaran === "kenderaan") return getWorldState().motor;
  if (l?.sasaran === "pintu") return sasaranNav()?.position ?? null;
  return null;
}

/** Laluan jalan dianjak ke lorong kiri; selekoh memakai purata dua arah. */
export function keLorong(t: readonly Titik[], anjak = LORONG): Titik[] {
  return t.map((p, i) => {
    const arah = [
      [t[i - 1], p],
      [p, t[i + 1]],
    ].flatMap(([a, b]) => {
      const d = a && b ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
      return d > 0.01 ? [{ x: (b.x - a.x) / d, z: (b.z - a.z) / d }] : [];
    });
    // Kiri bagi arah (dx, dz) ialah (dz, −dx).
    return {
      x: p.x + anjak * arah.reduce((n, a) => n + a.z, 0) * (arah.length === 2 && lurus(arah) ? 0.5 : 1),
      z: p.z - anjak * arah.reduce((n, a) => n + a.x, 0) * (arah.length === 2 && lurus(arah) ? 0.5 : 1),
    };
  });
}
const lurus = ([a, b]: Titik[]) => Math.abs(a.x * b.x + a.z * b.z) > 0.5;

/** Garis di tanah dari kurier ke tempat seterusnya. */
export function jejak(l: Langkah | null): Titik[] {
  const p = playerState.getPosition();
  const kini = { x: p.x, z: p.z };
  if (!playerState.isOnFoot()) {
    const s = sasaranNav();
    if (!s) return [];
    const jalan = keLorong(laluanSemasa(s));
    // Titik pertama ialah unjuran kurier pada jalan, jadi ia sudah di sebelahnya.
    return [kini, ...jalan.slice(1), pintuMasuk(s)];
  }
  const ke = titikSasaran(l);
  if (!ke) return [];
  return dalamGudang(kini) === dalamGudang(ke) ? [kini, ke] : [kini, AMBANG, ke];
}
