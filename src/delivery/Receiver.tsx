import { orangBerbayang } from "@/components/3d/BayangSentuh";
import { CharacterGLB, type CharacterKey } from "@/components/3d/CharacterGLB";
import { barangAcaraGeometry, parcelGeometry, playerState } from "@/components/3d/PlayerController";
import { begMakananGeometry } from "@/components/3d/beg-makanan";
import { BULK_BOX_SIZE, TIMBUNAN } from "@/components/3d/parcel-pose";
import { PINTU_RINGAN, arasPintu, buatPintu, pintuDekat, sasaranPintu } from "@/components/3d/pintu-masuk";
import { Pertukaran, capaiBayar, tanganBayar } from "@/components/3d/player/tangan-bayar";
import { solveTwoBoneIK } from "@/components/3d/rider-ik";
import { surfaceLift } from "@/components/3d/surface-lift";
import { isBulk } from "@/delivery/bulk";
import { canCollectCustomerCod } from "@/delivery/customer";
import { DELIVERY_ZONES, pendingCargo } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import type { DeliverySession } from "@/types/delivery";
import type { Musim } from "@/world/musim";
import { type Jantina, jantinaPenerima, premiseOf } from "@/world/premises";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Suspense, useEffect, useMemo, useState } from "react";
import { type Group, MathUtils, type Object3D, Vector3 } from "three";
import { ReceiverClothes } from "./ReceiverClothes";
import { ialahMakanan } from "./carry";
import { expressOutcome } from "./express";
import { receiverOutfit } from "./receiver-look";

/** Laju berjalan (m/s), dan masa (s) penerima memegang parsel sebelum masuk semula. */
const LAJU = 1.45;
const SIMPAN = 1.55;
/** Kotak pukal dilukis dengan geometri parsel biasa. */
const SKALA_PUKAL = 1.6;
/** Penerima keluar ke pintu bila pemain berada dalam jarak ini (m). */
export const RECEIVER_SHOW_RADIUS = 45;
const MODELS: Record<Jantina, CharacterKey> = { p: "receiverF", l: "receiverM" };

export type Spot = { id: string; x: number; z: number; model: CharacterKey };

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
      .filter((p) => isBulk(p) || p.acara)
      .map((packet) => session.targets[packet.id]),
  );
  return spots
    .filter((spot) => bulkZones.has(spot.id))
    .filter((s) => Math.hypot(s.x - position.x, s.z - position.z) <= RECEIVER_SHOW_RADIUS)
    .map((s) => s.id);
}

/** Penerima menunggu di hadapan pintu dan menghulur tangan semasa serah terima. */
export type Reaction = {
  zone: string;
  kind: "lewat" | "cod" | "gembira";
  bilangan: number;
  makanan: boolean;
  acara?: Musim;
};
function Resident({
  spot,
  receive,
  cash,
  preview,
  reaction,
  bilangan,
  beg,
  acara,
  pukal = false,
}: {
  spot: Spot;
  receive: boolean;
  cash: boolean;
  preview: boolean;
  reaction?: Reaction["kind"];
  bilangan: number;
  /** Pesanan makanan: beg digantung pada satu tangan. */
  beg: boolean;
  acara?: Musim;
  /** Pekerja premis: sudah menunggu di luar, dan membawa masuk kotak pukal. */
  pukal?: boolean;
}) {
  const group = useRef<Group>(null);
  const kotak = useRef<Group>(null);
  const parsel = useMemo(
    () => (beg ? begMakananGeometry() : acara ? barangAcaraGeometry(acara) : parcelGeometry()),
    [beg, acara],
  );
  useEffect(() => () => parsel.dispose(), [parsel]);
  const tukarWang = useMemo(() => new Pertukaran(), []);
  useEffect(() => () => tukarWang.buang(), [tukarWang]);
  const membayar = useRef(false);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    orangBerbayang.add(g);
    return () => void orangBerbayang.delete(g);
  }, []);
  const age = useRef(0);
  const done = useRef(0);
  // Sekali sahaja: kedudukan baharu selepas serahan akan melompatkan penerima kembali ke pintu.
  const laluan = PINTU_RINGAN[premiseOf(spot.id)];
  const [mula] = useState<[number, number, number]>(() =>
    receive || preview || pukal ? [spot.x, 0, spot.z] : [spot.x + laluan.dalam[0], 0, spot.z + laluan.dalam[1]],
  );
  const daun = useMemo(() => {
    const d = laluan.daun && buatPintu(laluan.daun);
    d?.akar.position.add(new Vector3(spot.x, 0, spot.z));
    return d;
  }, [laluan, spot]);
  useEffect(() => () => daun?.buang(), [daun]);
  const jalan = useRef({ laju: 0, pintu: 0 });
  const outfit = receiverOutfit(premiseOf(spot.id));
  const grip = useMemo(() => ({ point: new Vector3(), pole: new Vector3() }), []);
  const restore = useRef<(() => void)[]>([]);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    age.current += dt;
    done.current = reaction ? done.current + dt : 0;
    const retreat = done.current > SIMPAN;
    const player = playerState.getPosition();
    const approach = receive && !preview;
    const p = g.position;
    const tujuan = approach ? { x: player.x, z: Math.max(spot.z, player.z - 1.12) } : spot;
    const sasar = sasaranPintu(p, spot, laluan, retreat && !approach, tujuan);
    const dx = sasar.x - p.x;
    const dz = sasar.z - p.z;
    const baki = Math.hypot(dx, dz);
    const j = jalan.current;
    const akhir = retreat && !approach ? 2 : Math.hypot(tujuan.x - p.x, tujuan.z - p.z);
    j.laju = MathUtils.damp(j.laju, baki > 0.02 ? Math.min(LAJU, 0.3 + akhir * 3) : 0, 9, dt);
    const langkah = Math.min(baki, j.laju * Math.min(dt, 0.1));
    if (baki > 0.001) {
      p.x += (dx / baki) * langkah;
      p.z += (dz / baki) * langkah;
    }
    p.y = surfaceLift(p.x, p.z) + arasPintu(p.z, spot.z, laluan);
    const hadap = j.laju > 0.25 && akhir > 0.3 ? Math.atan2(dx, dz) : 0;
    const beza = Math.atan2(Math.sin(hadap - g.rotation.y), Math.cos(hadap - g.rotation.y));
    g.rotation.y += beza * (1 - Math.exp(-dt * 8));
    if (daun && laluan.daun) {
      const buka = j.laju > 0.2 && pintuDekat(p, spot, laluan.daun, retreat && !approach);
      j.pintu = MathUtils.clamp(j.pintu + (buka ? dt : -dt) / 0.4, 0, 1);
      daun.buka(j.pintu);
    }
    const sampai = receive && !preview && akhir < 0.3;
    membayar.current = tukarWang.kemas(Math.min(dt, 0.1), g, cash && sampai, sampai && !reaction, player.z - p.z);
  });
  function pose(root: Object3D) {
    const head = root.getObjectByName("head");
    if (!head) return;
    const t = age.current;
    const wave = receive || reaction || pukal ? 0 : Math.sin(Math.PI * MathUtils.clamp((t - 0.6) / 2, 0, 1)) ** 2;
    const strength = Math.sin(Math.PI * Math.min(1, done.current / SIMPAN));
    const remember = (bone: Object3D) => {
      const q = bone.quaternion.clone();
      restore.current.push(() => bone.quaternion.copy(q));
    };
    remember(head);
    head.rotation.x += strength * (reaction === "lewat" ? 0.42 : reaction === "cod" ? 0.32 : 0.18 * Math.sin(t * 9));
    head.rotation.y += wave * 0.16;
    let scene = root;
    while (scene.parent) scene = scene.parent;
    const box = receive && !preview ? scene.getObjectByName("parcel-grip") : reaction ? kotak.current : null;
    for (const side of [-1, 1]) {
      const arm = root.getObjectByName(`shoulder${side}`);
      const elbow = root.getObjectByName(`elbow${side}`);
      const hand = root.getObjectByName(`wrist${side}`);
      if (!arm || !elbow || !hand) continue;
      remember(arm);
      remember(elbow);
      if (membayar.current && side === -1) {
        // Tangan kanan membayar; tangan kiri menunggu parsel.
        remember(hand);
        capaiBayar(root, tanganBayar.pelanggan);
      } else if (beg && box?.visible) {
        if (side === 1) continue;
        box.localToWorld(grip.point.set(0, 0.05, 0));
        root.localToWorld(grip.pole.set(-0.6, 0.64, 0));
        solveTwoBoneIK(arm, elbow, hand, grip.point, grip.pole);
      } else if (box?.visible) {
        box.localToWorld(grip.point.set(-side * (pukal && receive ? BULK_BOX_SIZE[0] / 2 : 0.19), -0.055, 0.14));
        root.localToWorld(grip.pole.set(side * 0.6, 0.64, 0));
        solveTwoBoneIK(arm, elbow, hand, grip.point, grip.pole);
      } else if (side === 1) {
        arm.rotation.z += wave * 1.65;
        elbow.rotation.x -= wave * 1.25;
        elbow.rotation.z += wave * (1.06 + 0.36 * Math.sin(t * 12));
      }
    }
  }
  return (
    <>
      {daun && <primitive object={daun.akar} />}
      <group ref={group} name={`penerima-${spot.id}`} position={mula}>
        <Suspense fallback={null}>
          <CharacterGLB
            model={spot.model}
            pickClip={() => ({
              clip: receive && jalan.current.laju < 0.25 ? "take" : jalan.current.laju > 0.25 ? "walk" : "idle",
            })}
            beforeAnimate={() => {
              for (const undo of restore.current) undo();
              restore.current.length = 0;
            }}
            afterAnimate={pose}
          />
        </Suspense>
        <ReceiverClothes outfit={outfit} name={`pakaian-${outfit}`} female={spot.model === "receiverF"} />
        {/* Parsel yang baru diterima dibawa masuk ke rumah. */}
        <group
          ref={kotak}
          position={beg ? [-0.2, 0.92, 0.3] : [0, 1.04, pukal ? 0.42 : 0.3]}
          scale={pukal ? SKALA_PUKAL : 1}
          visible={!!reaction}
        >
          {TIMBUNAN.slice(0, beg ? 1 : bilangan).map(({ y, putar, skala }) => (
            <mesh key={y} geometry={parsel} position={[0, y, 0]} rotation-y={putar} scale={skala} castShadow>
              <meshStandardMaterial vertexColors roughness={0.9} />
            </mesh>
          ))}
        </group>
      </group>
      <primitive object={tukarWang.akar} />
    </>
  );
}

/** Siapa yang perlu dilukis dan apa yang sedang berlaku pada mereka; kedua-dua rupa berkongsi keadaan ini. */
export function useReceivers(reactionMs = 5800) {
  const [reaction, setReaction] = useState<Reaction>();
  useEffect(() => {
    let timeout: number;
    const off = useDeliveryStore.subscribe(({ session: s }, { session: before }) => {
      if (s.cargo === before.cargo) return;
      const diterima = s.cargo.filter(
        (p) => p.status === "delivered" && before.cargo.some((q) => q.id === p.id && q.status !== "delivered"),
      );
      const [packet] = diterima;
      if (!packet) return;
      setReaction({
        zone: s.targets[packet.id],
        kind:
          expressOutcome(packet, packet.updatedAt) === "lewat"
            ? "lewat"
            : packet.paymentMethod === "cod"
              ? "cod"
              : "gembira",
        bilangan: diterima.length,
        makanan: ialahMakanan(packet),
        acara: packet.acara,
      });
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setReaction(undefined), reactionMs);
    });
    return () => {
      off();
      window.clearTimeout(timeout);
    };
  }, [reactionMs]);
  const spots = useMemo<Spot[]>(
    () =>
      DELIVERY_ZONES.filter((z) => z.type === "delivery" && z.receiverHome !== false).map((z) => ({
        id: z.id,
        x: z.position.x,
        z: z.position.z - 1.5,
        model: MODELS[jantinaPenerima(z.id)],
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
        model: MODELS.l,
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

  const makanan = useDeliveryStore((s) => {
    const p = pendingCargo(s.session).find(ialahMakanan);
    return p && s.session.targets[p.id];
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
          { id: preview.zone.id, x: preview.zone.position.x, z: preview.zone.position.z - 1.5, model: MODELS.p },
        ]
      : spots;

  const residents = previewSpots
    .filter((s) => {
      if (handoverZone && s.id !== handoverZone) return false;
      if (s.id === handoverZone && activeHandover?.mood === "absent") return false;
      return shown.includes(s.id) || reaction?.zone === s.id || preview?.zone.id === s.id || handoverZone === s.id;
    })
    .map((spot) => ({
      spot,
      active: handoverZone === spot.id,
      receive: handoverZone === spot.id && canReceive,
      cash: handoverZone === spot.id && showCash,
      preview: !!preview,
      reaction: spot.id === reaction?.zone ? reaction.kind : undefined,
      bilangan: spot.id === reaction?.zone ? reaction.bilangan : 0,
      beg: spot.id === reaction?.zone ? reaction.makanan : makanan === spot.id,
      acara: spot.id === reaction?.zone ? reaction.acara : undefined,
    }));
  // Pekerja kekal sehingga kotak terakhir dibawa masuk, walaupun tiada lagi kotak untuk alamat itu.
  const penyambut = workerSpots
    .filter((s) => preview?.zone.id !== s.id && (workersShown.includes(s.id) || reaction?.zone === s.id))
    .map((spot) => ({
      spot,
      active: handoverZone === spot.id,
      receive: handoverZone === spot.id,
      cash: false,
      preview: false,
      bilangan: 1,
      beg: false,
      acara: spot.id === reaction?.zone ? reaction.acara : undefined,
      reaction: spot.id === reaction?.zone ? reaction.kind : undefined,
    }));
  return { residents, penyambut };
}

export function Receiver() {
  const { residents, penyambut } = useReceivers();
  return (
    <group>
      {residents.map(({ active: _, ...r }) => (
        <Resident key={r.spot.id} {...r} />
      ))}
      {penyambut.map(({ active: _, ...r }) => (
        <Resident key={r.spot.id} {...r} pukal />
      ))}
    </group>
  );
}
