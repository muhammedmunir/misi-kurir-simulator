import { CharacterGLB, type CharacterKey } from "@/components/3d/CharacterGLB";
import { playerState } from "@/components/3d/PlayerController";
import { isBulk } from "@/delivery/bulk";
import { canCollectCustomerCod } from "@/delivery/customer";
import { DELIVERY_ZONES, pendingCargo } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import type { DeliverySession } from "@/types/delivery";
import { premiseOf } from "@/world/premises";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ReceiverClothes } from "./ReceiverClothes";
import { receiverOutfit } from "./receiver-look";

/** Penerima keluar ke pintu bila pemain berada dalam jarak ini (m). */
export const RECEIVER_SHOW_RADIUS = 45;
const MODELS: CharacterKey[] = ["receiverF", "receiverM"];

type Spot = { id: string; x: number; z: number; model: CharacterKey };

/** Penerima yang patut dipaparkan untuk kedudukan pemain `p`. */
export function visibleReceivers(spots: readonly Spot[], p: { x: number; z: number }): string[] {
  return spots.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) <= RECEIVER_SHOW_RADIUS).map((s) => s.id);
}

/** Tapis alamat parsel aktif dahulu, kemudian guna jejari paparan asal. */
export function visiblePendingReceivers(
  spots: readonly Spot[],
  position: { x: number; z: number },
  session: DeliverySession,
): string[] {
  if (session.phase !== "delivering") return [];
  const pendingZones = new Set(pendingCargo(session).map((packet) => session.targets[packet.id]));
  return visibleReceivers(
    spots.filter((spot) => pendingZones.has(spot.id)),
    position,
  );
}

/**
 * Pekerja premis (Pelan 042): muncul di pintu zon `receiverHome: false`
 * hanya bila ada kotak pukal belum diserah untuk zon itu dalam kargo.
 */
export function visibleBulkWorkers(
  spots: readonly { id: string; x: number; z: number }[],
  position: { x: number; z: number },
  session: DeliverySession,
): string[] {
  if (session.phase !== "delivering") return [];
  const bulkZones = new Set(
    pendingCargo(session)
      .filter(isBulk)
      .map((packet) => session.targets[packet.id]),
  );
  return spots
    .filter((spot) => bulkZones.has(spot.id))
    .filter((s) => Math.hypot(s.x - position.x, s.z - position.z) <= RECEIVER_SHOW_RADIUS)
    .map((s) => s.id);
}

/** Penerima menunggu di hadapan pintu dan menghulur tangan semasa serah terima. */
export function Receiver() {
  const spots = useMemo<Spot[]>(
    () =>
      DELIVERY_ZONES.filter((z) => z.type === "delivery" && z.receiverHome !== false).map((z, i) => ({
        id: z.id,
        x: z.position.x,
        z: z.position.z - 1.5,
        model: MODELS[i % MODELS.length],
      })),
    [],
  );
  // Pekerja premis industri (Pelan 042): model Mini, muncul hanya untuk kotak pukal.
  const workerSpots = useMemo(
    () =>
      DELIVERY_ZONES.filter((z) => z.type === "delivery" && z.receiverHome === false).map((z) => ({
        id: z.id,
        x: z.position.x,
        z: z.position.z - 1.5,
      })),
    [],
  );
  const [shown, setShown] = useState<string[]>([]);
  const [workersShown, setWorkersShown] = useState<string[]>([]);
  const preview = useDeliveryStore((s) => s.handoverPreview);
  const handover = useDeliveryStore((s) => s.session.handover);
  const activeHandover = preview?.handover ?? handover;
  const handoverZone = activeHandover?.zoneId;
  const canReceive = canCollectCustomerCod(activeHandover?.mood);
  // Pelanggan COD menghulur wang kertas sehingga baki diberi.
  const showCash = useDeliveryStore((s) => {
    const h = s.session.handover;
    if (!h || h.codCollected || !canCollectCustomerCod(h.mood)) return false;
    return s.session.cargo.find((p) => p.id === h.packetId)?.paymentMethod === "cod";
  });

  useEffect(() => {
    const tick = () => {
      const session = useDeliveryStore.getState().session;
      const position = playerState.getPosition();
      const next = visiblePendingReceivers(spots, position, session);
      setShown((prev) => (prev.join() === next.join() ? prev : next));
      const nextWorkers = visibleBulkWorkers(workerSpots, position, session);
      setWorkersShown((prev) => (prev.join() === nextWorkers.join() ? prev : nextWorkers));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [spots, workerSpots]);

  const previewSpots =
    preview && !spots.some((spot) => spot.id === preview.zone.id)
      ? [
          ...spots,
          { id: preview.zone.id, x: preview.zone.position.x, z: preview.zone.position.z - 1.5, model: MODELS[0] },
        ]
      : spots;

  return (
    <group>
      {previewSpots
        .filter((s) => {
          if (handoverZone && s.id !== handoverZone) return false;
          if (s.id === handoverZone && activeHandover?.mood === "absent") return false;
          return shown.includes(s.id) || preview?.zone.id === s.id;
        })
        .map((s) => {
          const outfit = receiverOutfit(premiseOf(s.id));
          return (
            <group key={s.id} name={`penerima-${s.id}`} position={[s.x, 0, s.z]}>
              <Suspense fallback={null}>
                <CharacterGLB model={s.model} clip={handoverZone === s.id && canReceive ? "take" : "idle"} />
              </Suspense>
              <ReceiverClothes outfit={outfit} name={`pakaian-${outfit}`} female={s.model === "receiverF"} />
              {handoverZone === s.id && showCash && (
                <mesh position={[-0.2, 1.05, 0.38]} rotation={[-0.4, 0.3, 0]}>
                  <boxGeometry args={[0.3, 0.015, 0.14]} />
                  <meshStandardMaterial color="#5fae6e" roughness={0.8} />
                </mesh>
              )}
            </group>
          );
        })}
      {workerSpots
        .filter((s) => workersShown.includes(s.id) && preview?.zone.id !== s.id)
        .map((s) => (
          <group key={`pekerja-${s.id}`} name={`penerima-${s.id}`} position={[s.x, 0, s.z]}>
            <Suspense fallback={null}>
              <CharacterGLB model="receiverM" clip="idle" />
            </Suspense>
            <ReceiverClothes outfit="baju-kerja" name="pakaian-baju-kerja" female={false} />
          </group>
        ))}
    </group>
  );
}
