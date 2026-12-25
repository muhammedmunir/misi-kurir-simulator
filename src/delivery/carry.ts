/**
 * Parsel di tangan kurier — data tulen.
 *
 * Aliran fizikal:
 *  - "Bertolak" di gudang: kurier mengangkat semua parsel yang dimuat
 *    (1–3 kotak bertindan; ≥ 4 dalam guni) dan mesti meletakkannya dalam motor.
 *  - Tidak boleh menunggang sambil memegang barang.
 *  - Di alamat: ambil semua parsel untuk alamat berdekatan dari motor, bawa ke penerima dalam satu trip.
 *  - Penerima tiada: parsel kekal di tangan dan mesti diletak semula dalam motor.
 */
import { isBulk } from "@/delivery/bulk";
import { isPallet } from "@/delivery/pallet";
import { zoneById } from "@/lib/delivery-system";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { menerima } from "@/world/waktu-kerja";

/** Jarak maksimum (m) dari motor ke pintu alamat untuk mengambil parsel alamat itu. */
export const TAKE_RADIUS = 30;
/** Bilangan parsel di mana kurier memakai guni, bukan kotak bertindan. */
export const SACK_FROM = 4;

export type CarryKind = "none" | "box" | "stack" | "sack";

export function inHand(s: DeliverySession): string[] {
  return s.carry ?? [];
}

export function carryKind(count: number): CarryKind {
  if (count <= 0) return "none";
  if (count === 1) return "box";
  return count >= SACK_FROM ? "sack" : "stack";
}

/** Bungkusan makanan dalam beg plastik; kiriman pelanggan dan barang acara kekal sebagai kotak. */
export const ialahMakanan = (p: Pick<Packet, "makanan" | "khas" | "acara">): boolean =>
  !!p.makanan && !p.khas && !p.acara;

/** Letak semua barang di tangan ke dalam motor. */
export function stowCarry(s: DeliverySession, now: number): DeliverySession {
  const n = inHand(s).length;
  if (n === 0) return s;
  return {
    ...s,
    carry: [],
    interactionMessage: s.cargo.some((p) => p.id === s.carry?.[0] && ialahMakanan(p))
      ? "Makanan diletak dalam motor"
      : n >= SACK_FROM
        ? "Bakul parsel diletak dalam motor"
        : "Parsel diletak dalam motor",
    interactionMessageTime: now,
  };
}

/**
 * Parsel dalam motor (belum di tangan, masih untuk dihantar) yang alamatnya
 * paling dekat dengan motor, dalam TAKE_RADIUS. `null` jika tiada.
 */
export function takeableFromMotor(s: DeliverySession, motor: { x: number; z: number }, minit?: number): Packet | null {
  if (s.phase !== "delivering" && s.phase !== "returning") return null;
  const held = new Set(inHand(s));
  // Pelan 042: kotak pukal terlalu besar — hanya boleh ada SATU di tangan,
  // dan tidak boleh dicampur dengan parsel lain.
  const bulkHeld = inHand(s).some((id) => s.cargo.some((p) => p.id === id && isBulk(p)));
  let best: Packet | null = null;
  let bestD = TAKE_RADIUS;
  for (const p of s.cargo) {
    if (p.status !== "out_for_delivery" || isPallet(p) || held.has(p.id)) continue;
    if (!p.makanan && !menerima(s.targets[p.id], minit)) continue;
    if (bulkHeld || (isBulk(p) && inHand(s).length > 0)) continue;
    const zone = zoneById(s.targets[p.id]);
    if (!zone) continue;
    const d = Math.hypot(zone.position.x - motor.x, zone.position.z - motor.z);
    if (d <= bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Ambil semua parsel untuk alamat berdekatan dari motor; kotak pukal diambil satu demi satu. */
export function takeFromMotor(
  s: DeliverySession,
  motor: { x: number; z: number },
  now: number,
  minit?: number,
): DeliverySession {
  const p = takeableFromMotor(s, motor, minit);
  if (!p) {
    // Kotak pukal di tangan: mesej khusus supaya pemain tahu had satu kotak.
    const palletNear = s.cargo.some((packet) => {
      if (packet.status !== "out_for_delivery" || !isPallet(packet)) return false;
      const pos = zoneById(s.targets[packet.id])?.position;
      return pos && Math.hypot(pos.x - motor.x, pos.z - motor.z) <= TAKE_RADIUS;
    });
    const msg = inHand(s).some((id) => s.cargo.some((c) => c.id === id && isBulk(c)))
      ? "Satu kotak pukal sahaja"
      : palletNear
        ? "Palet dipunggah di dok kilang"
        : "Tiada parsel untuk alamat ini";
    return { ...s, interactionMessage: msg, interactionMessageTime: now };
  }
  const held = inHand(s);
  const zone = s.targets[p.id];
  const taken = isBulk(p)
    ? [p.id]
    : s.cargo
        .filter(
          (c) =>
            c.status === "out_for_delivery" &&
            s.targets[c.id] === zone &&
            !held.includes(c.id) &&
            !isBulk(c) &&
            !isPallet(c),
        )
        .map((c) => c.id);
  return {
    ...s,
    carry: [...held, ...taken],
    interactionMessage: isBulk(p)
      ? `Kotak pukal untuk ${p.receiverName} diambil`
      : taken.length > 1
        ? `${taken.length} parsel untuk ${zoneById(zone)?.name ?? p.receiverName} diambil`
        : `${ialahMakanan(p) ? "Makanan" : "Parsel"} untuk ${p.receiverName} diambil`,
    interactionMessageTime: now,
  };
}
