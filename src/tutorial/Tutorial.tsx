import { JENIS_NAIK, PERLU_SERVIS, naikTaraf } from "@/bengkel/naik-taraf";
import { copMenunggu, hariSebenar } from "@/career/hadir";
import { playerState } from "@/components/3d/PlayerController";
import { getWorldState } from "@/components/3d/player/world-state";
import { Ikon } from "@/components/Ikon";
import { shouldShowTouchControls } from "@/components/TouchJoystick";
import { inHand } from "@/delivery/carry";
import { canCollectCustomerCod } from "@/delivery/customer";
import { EXPRESS_MIN_REPUTATION } from "@/delivery/express";
import { modPenguji } from "@/dev/full-mode";
import { formatRinggit } from "@/lib/utils";
import { sasaranNav } from "@/navigation/laluan-semasa";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { VEHICLE_CATALOG, modelOf, namaKenderaan } from "@/vehicles/catalog";
import { STATION_GUIDANCE_FRACTION } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { TAHAP_GUDANG, nomborTahap } from "@/warehouse/naik-gudang";
import { syif } from "@/world/waktu-kerja";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { KadHadir } from "./KadHadir";
import { JUMLAH_LANGKAH, type Keadaan, type Langkah, langkahKini } from "./langkah";
import { petuaSeterusnya } from "./petua";
import { petuaDibaca, tamatTutorial, useBonus, useTutorial } from "./simpanan";
import "./tutorial.css";

const jarak = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function baca(mula: { x: number; z: number }): Keadaan {
  const { session: s } = useDeliveryStore.getState();
  const { activeVehicleId } = useGameStateStore.getState();
  const { motor } = getWorldState();
  const h = s.handover;
  const sasaran = sasaranNav();
  const paket = h && s.cargo.find((p) => p.id === h.packetId);
  return {
    phase: s.phase,
    bergerak: jarak(playerState.getPosition(), mula) > 2.5,
    meja: s.panelOpen
      ? { diimbas: s.inbound.filter((p) => p.status !== "received").length, dimuat: s.cargo.length }
      : null,
    tangan: inHand(s).length > 0,
    menunggang: !playerState.isOnFoot(),
    keParkir: sasaran?.parking ? jarak(motor, sasaran.parking) : Number.POSITIVE_INFINITY,
    kePintu: sasaran?.type === "delivery" ? jarak(motor, sasaran.position) : Number.POSITIVE_INFINITY,
    serahan: h
      ? {
          cod: paket?.paymentMethod === "cod" && !h.codCollected,
          bukti: h.proofTaken,
          terima: canCollectCustomerCod(h.mood) || h.mood === "neighbour",
        }
      : null,
    ringkasan: !!s.summary,
    kenderaan: namaKenderaan(activeVehicleId),
  };
}

function Kad({
  kepala,
  children,
  aksi,
  kelas = "",
}: { kepala: string; children: ReactNode; aksi: ReactNode; kelas?: string }) {
  // HUD disembunyikan di belakang panel pada telefon, jadi kad keluar daripadanya selagi panel terbuka.
  const panel = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  const kad = (
    <section className={`ajar ${panel ? "ajar--panel" : kelas}`} aria-label={kepala}>
      <p className="ajar__kepala">{kepala}</p>
      <div className="ajar__isi" aria-live="polite">
        {children}
      </div>
      {aksi}
    </section>
  );
  return panel ? createPortal(kad, document.body) : kad;
}

function Panduan() {
  const [mula] = useState(() => ({ ...playerState.getPosition() }));
  const [asal] = useState(() => useGameStateStore.getState().player?.successfulDeliveries ?? 0);
  const serahan = useGameStateStore((s) => s.player?.successfulDeliveries ?? 0);
  const [faham, setFaham] = useState(false);
  const [langkah, setLangkah] = useState<Langkah | null>(null);
  const [sudahPulang, setSudahPulang] = useState(false);
  useEffect(() => {
    const kira = () => {
      const k = langkahKini(baca(mula), shouldShowTouchControls());
      setLangkah((l) => (l?.teks === k?.teks ? l : k));
      if (useDeliveryStore.getState().session.summary) setSudahPulang(true);
      else if (sudahPulang) tamatTutorial();
    };
    kira();
    const id = window.setInterval(kira, 250);
    return () => window.clearInterval(id);
  }, [mula, sudahPulang]);

  if (serahan > asal && !faham)
    return (
      <Kad
        kepala="Penghantaran pertama siap"
        aksi={
          <button type="button" className="ajar__tekan" onClick={() => setFaham(true)}>
            Faham
          </button>
        }
      >
        <ul>
          <li>
            <b>Wang</b> untuk membeli dan menaik taraf kenderaan.
          </li>
          <li>
            <b>XP</b> menaikkan tahap dan pangkat anda.
          </li>
          <li>
            <b>Bintang reputasi</b> menambah bayaran, 5% bagi setiap bintang.
          </li>
        </ul>
      </Kad>
    );
  if (!langkah) return null;
  return (
    <Kad
      kepala={`Tutorial ${langkah.nombor}/${JUMLAH_LANGKAH}`}
      aksi={
        <button type="button" className="ajar__langkau" onClick={tamatTutorial}>
          Langkau tutorial
        </button>
      }
    >
      <p>{langkah.teks}</p>
    </Kad>
  );
}

function Petua() {
  const [papar, setPapar] = useState<{ id: string; teks: string } | null>(null);
  const sibuk = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  useEffect(() => {
    if (papar) return;
    const id = window.setInterval(() => {
      const { player, vehicles, activeVehicleId } = useGameStateStore.getState();
      const { session } = useDeliveryStore.getState();
      const v = activeVehicleOf(vehicles, activeVehicleId);
      if (!player || !v || session.panelOpen || session.handover || session.summary) return;
      const model = modelOf(v.id);
      const kini = model?.price ?? 0;
      const mampu = VEHICLE_CATALOG.filter(
        (m) =>
          m.price > kini &&
          m.price <= player.money &&
          (m.minLevel ?? 0) <= player.level &&
          !vehicles.some((x) => x.id === m.id && x.owned),
      ).sort((a, b) => b.price - a.price)[0];
      const gudang = TAHAP_GUDANG[nomborTahap(player) + 1];
      const naik = JENIS_NAIK.map((jenis) => naikTaraf(v, jenis))
        .flatMap((n) => (n.ok ? [n.price] : []))
        .sort((a, b) => a - b)[0];
      setPapar(
        petuaSeterusnya(
          {
            ekspres: player.reputation >= EXPRESS_MIN_REPUTATION,
            jenis: model?.kind,
            tenagaRendah: model?.energy !== "manusia" && v.fuel < v.specs.fuelCapacity * STATION_GUIDANCE_FRACTION,
            elektrik: model?.energy === "elektrik",
            naik: naik && naik <= player.money ? formatRinggit(naik) : null,
            gudang: nomborTahap(player),
            naikGudang:
              gudang && gudang.harga <= player.money ? { nama: gudang.nama, harga: formatRinggit(gudang.harga) } : null,
            perluServis: v.condition < PERLU_SERVIS,
            mampu: mampu ? { nama: mampu.name, harga: formatRinggit(mampu.price) } : null,
          },
          useTutorial.getState().petua,
        ),
      );
    }, 1500);
    return () => window.clearInterval(id);
  }, [papar]);
  // Petua yang muncul sebelum panel dibuka menunggu; ia tidak menutup tab atau butang panel itu.
  if (!papar || sibuk) return null;
  return (
    <Kad
      kepala="Petua"
      aksi={
        <button
          type="button"
          className="ajar__tekan"
          onClick={() => {
            petuaDibaca(papar.id);
            setPapar(null);
          }}
        >
          Faham
        </button>
      }
    >
      <p>{papar.teks}</p>
    </Kad>
  );
}

/** Butang di bar atas selagi bonus hari ini belum diambil. */
export function ButangBonus({ disabled }: { disabled: boolean }) {
  const { ada, buka } = useBonus();
  if (!ada) return null;
  return (
    <button
      type="button"
      className="hud-bonus"
      title="Bonus harian"
      aria-expanded={buka}
      disabled={disabled}
      onClick={() => useBonus.setState({ buka: !buka })}
    >
      <Ikon nama="hadiah" />
      <span>Bonus</span>
    </button>
  );
}

/** Kekunci yang sedang ditahan ketika kad muncul tidak menutupnya sebelum sempat dibaca. */
const MASA_BACA = 1500;

/** Cop kehadiran hari sebenar. Kad mengecil kepada butang di bar atas sebaik pemain membuat perkara lain. */
function Kehadiran({ onAmbil }: { onAmbil: () => void }) {
  const hadir = useGameStateStore((s) => s.career.hadir);
  const sibuk = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  const cop = copMenunggu(hadir, hariSebenar());
  useEffect(() => {
    const tutup = () => useBonus.setState({ buka: false });
    if (sibuk) return tutup();
    const mula = performance.now();
    const lain = (e: Event) => {
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(".ajar--hadir, .hud-bonus")) return;
      if (e.type === "pointerdown" || performance.now() - mula > MASA_BACA) tutup();
    };
    window.addEventListener("pointerdown", lain, true);
    window.addEventListener("keydown", lain, true);
    return () => {
      window.removeEventListener("pointerdown", lain, true);
      window.removeEventListener("keydown", lain, true);
    };
  }, [sibuk]);
  if (!cop || sibuk) return null;
  return (
    <Kad
      kelas="ajar--hadir kertas"
      kepala={`Kad kehadiran, cop ke-${cop.ke + 1}`}
      aksi={
        <button
          type="button"
          className="ajar__tekan"
          onClick={() => {
            const upah = useGameStateStore.getState().ambilHadir();
            if (upah) useGameStateStore.setState({ missionNotice: { text: `Kehadiran +${formatRinggit(upah)}` } });
            onAmbil();
          }}
        >
          Ambil {formatRinggit(cop.upah)}
        </button>
      }
    >
      <KadHadir terkumpul={cop.ke} menunggu />
      <p>Cop tidak hilang jika anda terlepas sehari.</p>
    </Kad>
  );
}

/** Solo sahaja. Kurier baharu mendapat tutorial; selepas itu setiap ciri diterangkan sekali apabila ia muncul. */
export function Tutorial() {
  const { selesai, ulang } = useTutorial();
  const [baharu] = useState(() => (useGameStateStore.getState().player?.successfulDeliveries ?? 0) === 0);
  const malam = useGameStateStore((s) => syif(s.worldMinutes) === "malam");
  const [hadir, setHadir] = useState(false);
  useEffect(() => {
    const semak = () => setHadir(!!copMenunggu(useGameStateStore.getState().career.hadir, hariSebenar()));
    semak();
    // Tab yang dibiarkan terbuka semalaman disemak semula apabila pemain kembali.
    document.addEventListener("visibilitychange", semak);
    return () => document.removeEventListener("visibilitychange", semak);
  }, []);
  const buka = useBonus((s) => s.buka);
  const panduan = !selesai && (baharu || ulang);
  const ada = hadir && !modPenguji && !panduan && !(malam && !selesai);
  useEffect(() => {
    useBonus.setState({ ada, buka: ada });
    return () => useBonus.setState({ ada: false });
  }, [ada]);
  if (modPenguji || (malam && !selesai)) return null;
  if (panduan) return <Panduan />;
  return ada && buka ? <Kehadiran onAmbil={() => setHadir(false)} /> : <Petua />;
}
