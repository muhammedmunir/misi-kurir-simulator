/** Parsel pertama kurier baharu: rumah yang dekat dan sudah dibayar. COD dan alamat jauh datang selepas itu. */
import type { DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { namaPenerima } from "@/world/premises";

/** Hadiah Abang Din (RM) selepas serahan pertama dalam tutorial. */
export const HADIAH_PERTAMA = 20;

export function mudahkanPertama(
  { packets, targets }: { packets: Packet[]; targets: Record<string, string> },
  alamat: readonly DeliveryZone[],
  gudang: DeliveryZone,
): { packets: Packet[]; targets: Record<string, string> } {
  const [asal, ...lain] = packets;
  const jarak = (z: DeliveryZone) =>
    Math.abs(z.position.x - gudang.position.x) + Math.abs(z.position.z - gudang.position.z);
  const dekat = alamat.filter((z) => z.receiverHome !== false).sort((a, b) => jarak(a) - jarak(b))[0];
  if (!asal || !dekat) return { packets, targets };
  const pertama: Packet = {
    ...asal,
    receiverName: namaPenerima(dekat.id),
    receiverAddress: dekat.name,
    areaCode: dekat.areaCode,
    paymentMethod: "prepaid",
    codAmount: 0,
    priority: "normal",
  };
  return { packets: [pertama, ...lain], targets: { ...targets, [asal.id]: dekat.id } };
}
