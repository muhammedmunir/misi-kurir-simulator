import { diketepikan } from "@/cabaran/asal";
import { sasaranLumba } from "@/cabaran/lumba";
import { playerState } from "@/components/3d/PlayerController";
import type { NamaIkon } from "@/components/Ikon";
import { isProfileOpen } from "@/lib/profile-panel";
import { formatDistance, navTo } from "@/navigation/nav";
import { useDeliveryStore } from "@/store/delivery";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { pemainDiikut } from "./ikut-pemain";
import { belokanSeterusnya, panjang } from "./laluan";
import { laluanSemasa, pintuMasuk, sasaranNav } from "./laluan-semasa";
import type { TujuPandu } from "./tuju-pandu";

const ARAHAN = {
  kiri: ["kiri", "Belok kiri"],
  kanan: ["kanan", "Belok kanan"],
  pusing: ["pusing", "Pusing balik"],
  lurus: ["lurus", "Terus"],
} as const satisfies Record<string, readonly [NamaIkon, string]>;

export interface Papan {
  name: string;
  dist: string;
  turn: number;
  ikon: NamaIkon;
  arahan?: string;
}

/** Jarak arahan dibundarkan ke 10 m supaya papan tidak berkelip setiap langkah. */
const dekat = (m: number) => (m < 15 ? "sekarang" : formatDistance(Math.round(m / 10) * 10));

/** Hendal mula membantu pemandu berhenti apabila baki laluan kurang daripada ini (m). */
const HAMPIR = 60;

/** Tempat berhenti yang sudah hampir; tiada semasa berjalan, berlumba atau mengikut kawan. */
export function bacaTujuPandu(): TujuPandu | null {
  const pos = playerState.getPosition();
  if (playerState.isOnFoot() || diketepikan() || sasaranLumba(pos) || pemainDiikut()) return null;
  const target = sasaranNav();
  if (!target) return null;
  const { x, z } = pintuMasuk(target);
  const heading = playerState.getHeading();
  const laluan = laluanSemasa(target);
  if (laluan.length >= 2)
    return panjang(laluan) < HAMPIR ? { x, z, pusing: belokanSeterusnya(laluan, heading).jenis === "pusing" } : null;
  const maju = (x - pos.x) * Math.sin(heading) + (z - pos.z) * Math.cos(heading);
  return { x, z, pusing: maju < -4 };
}

/** Arahan semasa ke sasaran, untuk papan arah dan skrin telefon pada hendal. */
export function bacaArahan(): Papan | null {
  const { session, handoverPreview } = useDeliveryStore.getState();
  if (
    session.panelOpen ||
    session.handover ||
    handoverPreview ||
    isProfileOpen() ||
    useFuelStation.getState().station ||
    useCharging.getState().station
  )
    return null;
  const target = sasaranNav();
  if (!target) return null;
  const pos = playerState.getPosition();
  const heading = playerState.getHeading();
  const kaki = playerState.isOnFoot();
  // Pemandu dibawa ke kotak parkir, pejalan kaki ke pintu.
  const { distance, turn } = navTo({ x: pos.x, z: pos.z }, heading, kaki ? target.position : pintuMasuk(target));
  const laluan = kaki ? [] : laluanSemasa(target);
  if (laluan.length < 2) return { name: target.name, dist: formatDistance(distance), turn, ikon: "lurus" };
  // Memandu: arahan ikut jalan; anak panah terus akan menunjuk ke arah bangunan.
  const { jenis, jarak } = belokanSeterusnya(laluan, heading);
  const [ikon, teks] = ARAHAN[jenis];
  return {
    name: target.name,
    dist: formatDistance(panjang(laluan)),
    turn: 0,
    ikon,
    arahan: jenis === "pusing" ? teks : `${teks} ${jenis === "lurus" ? "" : dekat(jarak)}`.trim(),
  };
}
