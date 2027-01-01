/** Langkah semasa dikongsi oleh kad, butang sentuh, jejak di tanah dan Abang Din dalam dunia. */
import { playerState } from "@/components/3d/PlayerController";
import { dalamGudang } from "@/components/3d/player/colliders";
import { getWorldState } from "@/components/3d/player/world-state";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import type { Titik } from "@/navigation/laluan";
import { laluanSemasa, pintuMasuk, sasaranNav } from "@/navigation/laluan-semasa";
import { useDeliveryStore } from "@/store/delivery";
import { pulanganKini } from "@/warehouse/pulangan";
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
/** Ruang (m) antara jejak dengan dinding luar gudang. */
const TEPI_DINDING = 1.8;

/** Penjuru gudang yang perlu dikelilingi dari luar untuk sampai ke pintu hadapan. */
export function keliling(p: Titik): Titik[] {
  const belakang = WAREHOUSE.center.z + WAREHOUSE.depth / 2;
  // Di hadapan, atau di muka pintu: jalan terus.
  if (p.z < AMBANG.z || (Math.abs(p.x - AMBANG.x) < WAREHOUSE.width / 2 && p.z < belakang)) return [];
  const sisi = Math.sign(p.x - AMBANG.x) || 1;
  const x = AMBANG.x + sisi * (WAREHOUSE.width / 2 + TEPI_DINDING);
  const depan = { x, z: AMBANG.z - TEPI_DINDING };
  return p.z > belakang && Math.abs(p.x - AMBANG.x) < WAREHOUSE.width / 2 + TEPI_DINDING
    ? [{ x, z: belakang + TEPI_DINDING }, depan]
    : [depan];
}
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

/** Pintu dan meja lebih dekat daripada ini dituju dengan berjalan; selebihnya, kurier ke kenderaannya dahulu. */
export const JALAN_KAKI = 30;

/** Selepas tutorial: parsel masih dalam kenderaan bermaksud ke kenderaan, parsel di tangan bermaksud ke pintu. */
export function titikBerjalan(): Titik | null {
  // Parsel pulangan diambil dari kenderaan dahulu, kemudian dibawa ke meja.
  const { ambil } = pulanganKini();
  if (ambil.length > 0) return getWorldState().motor;
  const s = sasaranNav();
  const p = playerState.getPosition();
  const { session } = useDeliveryStore.getState();
  const dekat = !!s && Math.hypot(s.position.x - p.x, s.position.z - p.z) < JALAN_KAKI;
  const ambilDahulu = session.phase === "delivering" && s?.type === "delivery" && !session.carry?.length;
  return dekat && !ambilDahulu ? s.position : s && getWorldState().motor;
}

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
  const ke = l ? titikSasaran(l) : titikBerjalan();
  if (!ke) return [];
  return dalamGudang(kini) === dalamGudang(ke)
    ? [kini, ke]
    : [kini, ...(dalamGudang(kini) ? [] : keliling(kini)), AMBANG, ke];
}

type Kotak = { left: number; right: number; top: number; bottom: number };
/**
 * Kedudukan kiri belon Abang Din yang tidak menutup peta kecil. Peta berada di kiri pada telefon dan di kanan pada
 * komputer; belon beralih ke sisi yang menghadap tengah skrin dan tidak pernah keluar dari skrin.
 */
export function elakPeta(
  b: { kiri: number; atas: number; w: number; h: number },
  peta: Kotak,
  lebar: number,
  tepi: { kiri: number; kanan: number },
): number {
  const bertindih =
    b.atas < peta.bottom + 6 && b.atas + b.h > peta.top - 6 && b.kiri < peta.right + 8 && b.kiri + b.w > peta.left - 8;
  if (!bertindih) return b.kiri;
  const alih = peta.left + peta.right < lebar ? peta.right + 8 : peta.left - b.w - 8;
  return Math.max(tepi.kiri, Math.min(alih, lebar - b.w - tepi.kanan));
}
