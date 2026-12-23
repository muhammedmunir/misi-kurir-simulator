import { playerState } from "@/components/3d/PlayerController";
import { Ikon, type NamaIkon } from "@/components/Ikon";
import { isProfileOpen } from "@/lib/profile-panel";
import { formatDistance, navTo } from "@/navigation/nav";
import { useDeliveryStore } from "@/store/delivery";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { useEffect, useState } from "react";
import { belokanSeterusnya, panjang } from "./laluan";
import { laluanSemasa, pintuMasuk, sasaranNav } from "./laluan-semasa";

const ARAHAN = {
  kiri: ["kiri", "Belok kiri"],
  kanan: ["kanan", "Belok kanan"],
  pusing: ["pusing", "Pusing balik"],
  lurus: ["lurus", "Terus"],
} as const satisfies Record<string, readonly [NamaIkon, string]>;

interface Papan {
  name: string;
  dist: string;
  turn: number;
  ikon: NamaIkon;
  arahan?: string;
}

/** Jarak arahan dibundarkan ke 10 m supaya papan tidak berkelip setiap langkah. */
const dekat = (m: number) => (m < 15 ? "sekarang" : formatDistance(Math.round(m / 10) * 10));

function read(): Papan | null {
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

export function NavArrow() {
  const [papan, setPapan] = useState(read);
  useEffect(() => {
    const id = setInterval(() => {
      const kini = read();
      setPapan((lama) =>
        kini &&
        lama &&
        kini.name === lama.name &&
        kini.dist === lama.dist &&
        kini.ikon === lama.ikon &&
        kini.arahan === lama.arahan &&
        Math.abs(kini.turn - lama.turn) <= 0.05
          ? lama
          : kini,
      );
    }, 100);
    return () => clearInterval(id);
  }, []);

  if (!papan) return null;
  return (
    <div className="nav-hud">
      <div className="nav-hud__arrow" style={{ transform: `rotate(${papan.turn}rad)` }} data-nav-arrow>
        <Ikon nama={papan.ikon} saiz={30} />
      </div>
      <div className="nav-hud__teks">
        {papan.arahan && <span className="nav-hud__arahan">{papan.arahan}</span>}
        <span className="nav-hud__target">{papan.name}</span>
      </div>
      <span className="nav-hud__dist">{papan.dist}</span>
    </div>
  );
}
