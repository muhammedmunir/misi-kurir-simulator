import { isBulk } from "@/delivery/bulk";
import { inHand } from "@/delivery/carry";
import { isPallet } from "@/delivery/pallet";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";

/**
 * Satu lawatan: semua parsel di tangan untuk alamat serah terima semasa, parsel yang sedang dipaparkan dahulu.
 * Kotak pukal diserahkan satu demi satu kerana hanya satu muat di tangan.
 */
export function visitPackets(s: DeliverySession): Packet[] {
  const h = s.handover;
  const first = s.cargo.find((p) => p.id === h?.packetId);
  if (!h || !first) return [];
  if (isBulk(first)) return [first];
  const held = inHand(s);
  const rest = s.cargo.filter(
    (p) =>
      p !== first &&
      p.status === "out_for_delivery" &&
      held.includes(p.id) &&
      s.targets[p.id] === h.zoneId &&
      !isBulk(p) &&
      !isPallet(p),
  );
  return [first, ...rest];
}

/** Jumlah tunai yang perlu dikutip bagi satu lawatan (RM). */
export function visitCod(packets: readonly Packet[]): number {
  return Math.round(packets.reduce((t, p) => (p.paymentMethod === "cod" ? t + p.codAmount : t), 0) * 100) / 100;
}
