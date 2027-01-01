import { useAcara, useAcaraAktif } from "@/acara/PanelAcara";
import { acaraKini } from "@/acara/acara";
import { isMissionComplete } from "@/career/missions";
import { grades, rank } from "@/career/ranks";
import { playerState } from "@/components/3d/player/world-state";
import { kenderaanPesanan } from "@/delivery/makanan";
import { DENDA_LEWAT, DENDA_SEHARI } from "@/delivery/tamat-hari";
import { useOnlineWorld } from "@/lib/online-world";
import { isMapOpen, setProfileOpen } from "@/lib/profile-panel";
import { formatRinggit } from "@/lib/utils";
import { untukEsok } from "@/malam/esok";
import { kiraPulang } from "@/malam/pulang";
import { useTamat } from "@/malam/tamat";
import { BENGKEL, RUMAH, type Tempat, geraiTerdekat, useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { modelOf } from "@/vehicles/catalog";
import { musimKini, notisMusim } from "@/world/musim";
import { type Syif, TUTUP, type TahapPulang, kenderaanMalam, syif } from "@/world/waktu-kerja";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AjakSokong } from "./AjakSokong";
import { KadSimpan } from "./KadSimpan";
import { Cop } from "./KodBar";
import { KongsiHasil } from "./KongsiHasil";
import { useMasaNotis } from "./masa-notis";

const useSyif = () => useGameStateStore((s) => syif(s.worldMinutes));
const TEKS_PULANG: Record<TahapPulang, string> = {
  hijau: "Pulang sebelum 9 malam",
  kuning: "Mula pulang",
  merah: "Balik sekarang",
};

/** Di bawah jam: warna dan ayat bertukar apabila masa untuk pulang semakin suntuk. */
export function CipSyif() {
  const malam = useSyif() === "malam";
  const bekerja = useGameStateStore((s) => kenderaanMalam(modelOf(s.activeVehicleId)?.kind));
  const [pulang, setPulang] = useState(kiraPulang);
  useEffect(() => {
    const id = window.setInterval(
      () =>
        setPulang((lama) => {
          const kini = kiraPulang();
          return kini?.tahap === lama?.tahap && kini?.perlu === lama?.perlu ? lama : kini;
        }),
      500,
    );
    return () => window.clearInterval(id);
  }, []);
  // Waktu rehat diterangkan oleh kad tugasan di bawah, bukan dua kali.
  if (malam) return bekerja ? <p className="hud-syif">Kerja malam, bayaran +50%</p> : null;
  if (!pulang) return null;
  return (
    <p className="hud-syif" data-tahap={pulang.tahap}>
      {TEKS_PULANG[pulang.tahap]}{" "}
      <span>
        {pulang.perlu} min<i> ke gudang</i>
      </span>
    </p>
  );
}

const teks = (kini: Syif, online?: boolean): string | null =>
  kini === "akhir"
    ? "Pukul 8 malam. Rumah dan kedai sudah tutup. Bawa balik parsel ke gudang sebelum 9 malam."
    : kini === "siang"
      ? "Pukul 8 pagi. Semua alamat sudah buka."
      : online
        ? "Pukul 9 malam. Singgah di gerai, atau ambil kerja malam dengan van atau lori."
        : null;

/** Diumumkan hanya apabila waktu bertukar semasa bermain, bukan sebaik simpanan dimuat. */
export function NotisSyif({ online }: { online?: boolean }) {
  const kini = useSyif();
  const lama = useRef(kini);
  const [papar, setPapar] = useState<Syif>();
  useEffect(() => {
    if (lama.current === kini) return;
    lama.current = kini;
    setPapar(kini);
  }, [kini]);
  const kelihatan = useMasaNotis(papar, setPapar, 8000);
  const mesej = kelihatan && teks(kelihatan, online);
  return mesej ? <output className="notis notis--waktu">{mesej}</output> : null;
}

let musimDiumum = false;
/** Solo sahaja, kerana kesan musim tidak dikira dalam bilik online. Diumumkan sekali setiap lawatan, selepas tutorial. */
export function NotisMusim({ halang }: { halang: boolean }) {
  const acara = useAcaraAktif();
  const online = useOnlineWorld((s) => s.active);
  const musim = online ? null : musimKini();
  const belajar = useTutorial((s) => s.mula && !s.selesai);
  const [papar, setPapar] = useState<true>();
  useEffect(() => {
    if (!musim || musimDiumum || belajar) return;
    const buka = window.setTimeout(() => {
      musimDiumum = true;
      setPapar(true);
    }, 2500);
    return () => window.clearTimeout(buka);
  }, [musim, belajar]);
  const kelihatan = useMasaNotis(papar, setPapar, acaraKini() ? 12_000 : 8000);
  if (!kelihatan || !musim) return null;
  return (
    <output className="notis notis--waktu">
      {notisMusim(musim, new Date())}
      {acara && (
        <button
          type="button"
          className="notis__tekan"
          aria-label={`Lihat acara ${acara.tajuk}`}
          disabled={halang}
          onClick={() => {
            setPapar(undefined);
            useAcara.setState({ buka: true });
          }}
        >
          Lihat
        </button>
      )}
    </output>
  );
}

/** Solo sahaja. Ringkasan muncul sekali selepas 21:00, sebaik kenderaan berhenti dan tiada panel lain terbuka. */
export function TamatKerja({ halang }: { halang: boolean }) {
  const ringkasan = useTamat((s) => s.ringkasan);
  const pagi = useTamat((s) => s.pagi);
  const [berhenti, setBerhenti] = useState(false);
  const [buka, setBuka] = useState(false);
  const hari = useGameStateStore((s) => s.career.day + 1);

  useEffect(() => {
    if (!ringkasan) {
      setBerhenti(false);
      setBuka(false);
      return;
    }
    // Di belakang peta, ringkasan tidak kelihatan dan Escape akan menutup kedua-duanya.
    const id = window.setInterval(
      () => setBerhenti(!isMapOpen() && (playerState.isOnFoot() || Math.abs(playerState.getSpeed()) < 0.5)),
      200,
    );
    return () => window.clearInterval(id);
  }, [ringkasan]);
  useEffect(() => {
    if (ringkasan && berhenti && !halang) setBuka(true);
  }, [ringkasan, berhenti, halang]);
  useEffect(() => {
    if (!pagi) return;
    const id = window.setTimeout(() => useTamat.setState({ pagi: false }), 1800);
    return () => window.clearTimeout(id);
  }, [pagi]);

  if (pagi)
    // Di luar HUD supaya peta mini dan papan arah turut dilindungi.
    return createPortal(
      <output className="tirai-pagi">
        <b>Hari {hari}</b>
        <span>8:00 pagi</span>
      </output>,
      document.body,
    );
  return ringkasan && buka ? <Ringkasan /> : null;
}

function Ringkasan() {
  const career = useGameStateStore((s) => s.career);
  // Hari yang diringkaskan kekal walaupun panel dibiarkan terbuka melepasi 8 pagi.
  const hariBertukar = useGameStateStore((s) => s.worldMinutes < TUTUP);
  const malam = useSyif() === "malam";
  const bekerja = useGameStateStore((s) => kenderaanMalam(modelOf(s.activeVehicleId)?.kind)) && malam;
  const makanan = useGameStateStore((s) => kenderaanPesanan(modelOf(s.activeVehicleId)?.kind));
  const r = useTamat((s) => s.ringkasan);
  const nama = useGameStateStore((s) => s.player?.name ?? "Kurier");
  const pangkat = useGameStateStore((s) => grades[rank(s.player)].name);
  const esok = useGameStateStore(
    (s) =>
      s.player &&
      untukEsok(s.career, { player: s.player, vehicles: s.vehicles, cawangan: s.career.pasukan?.cawangan ?? 0 }),
  );
  const utama = useRef<HTMLButtonElement>(null);
  // Dipasang bersama dialog: Escape yang ditekan sebaik ia muncul tidak boleh hilang.
  useLayoutEffect(() => {
    setProfileOpen(true, "tamat");
    utama.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && useTamat.setState({ ringkasan: null });
    window.addEventListener("keydown", esc);
    return () => {
      setProfileOpen(false, "tamat");
      window.removeEventListener("keydown", esc);
    };
  }, []);
  if (!r) return null;
  const pergi = (tuju: Tempat | null) => {
    useTempat.setState({ tuju });
    useTamat.setState({ ringkasan: null });
  };
  const semalam = hariBertukar ? career.semalam : undefined;
  const parsel = (career.today ?? 0) + (semalam?.today ?? 0);
  return (
    <dialog
      open
      className="wh-panel wh-summary wh-tempat"
      style={{ pointerEvents: "auto" }}
      aria-labelledby="tamat-tajuk"
    >
      <h2 id="tamat-tajuk" className="wh-panel__title">
        Kerja hari {career.day + (semalam ? 0 : 1)} selesai
      </h2>
      <p className="wh-summary__upah">
        <span>Pendapatan</span>
        <strong>{formatRinggit((career.earned ?? 0) + (semalam?.earned ?? 0))}</strong>
        <Cop>Hari {career.day + (semalam ? 0 : 1)}</Cop>
      </p>
      {parsel > 0 && (
        <KongsiHasil
          hasil={{
            nama,
            hari: career.day + (semalam ? 0 : 1),
            pendapatan: (career.earned ?? 0) + (semalam?.earned ?? 0),
            parsel,
            pangkat,
          }}
        />
      )}
      <dl className="wh-summary__grid">
        <div className="wh-summary__row">
          <dt>Parsel dihantar</dt>
          <dd>{parsel}</dd>
        </div>
        {!semalam && (
          <div className="wh-summary__row">
            <dt>Misi harian siap</dt>
            <dd>
              {career.missions.filter(isMissionComplete).length} / {career.missions.length}
            </dd>
          </div>
        )}
        {r.disimpan > 0 && (
          <div className="wh-summary__row">
            <dt>Disimpan untuk esok</dt>
            <dd>{r.disimpan}</dd>
          </div>
        )}
        {r.hilang > 0 && (
          <div className="wh-summary__row">
            <dt>Diambil kurier lain</dt>
            <dd>{r.hilang}</dd>
          </div>
        )}
        {r.denda > 0 && (
          <div className="wh-summary__row">
            <dt>Reputasi</dt>
            <dd>−{r.denda}</dd>
          </div>
        )}
        {r.pasukan?.map((k) => (
          <div className="wh-summary__row" key={k.id}>
            <dt>
              {k.nama}
              {k.nota && <small> {k.nota}</small>}
            </dt>
            <dd>
              {k.untung < 0 ? "−" : "+"}
              {formatRinggit(Math.abs(k.untung))}
            </dd>
          </div>
        ))}
      </dl>
      {esok && !r.amaran && (
        <p className="wh-panel__note">
          <strong>Untuk esok</strong> {esok}
        </p>
      )}
      {r.amaran && (
        <p className="wh-panel__note">
          Anda tidak sempat pulang sebelum 9 malam. Hari pertama tiada tolakan. Mulai esok, setiap parsel lewat menolak{" "}
          {DENDA_LEWAT} reputasi, paling banyak {DENDA_SEHARI} sehari, dan parsel itu diberikan kepada kurier lain.
        </p>
      )}
      {r.hilang > 0 && (
        <p className="wh-panel__note">Pulang ke gudang sebelum 9 malam untuk mengekalkan parsel anda.</p>
      )}
      {bekerja && (
        <p className="wh-panel__note">
          Kilang dan stor masih menerima. Ambil muatan di gudang untuk kerja malam dengan bayaran +50%.
        </p>
      )}
      {makanan && (
        <p className="wh-panel__note">
          Gerai masih mencari penghantar makanan hingga 1 pagi. Tekan Pesanan di atas skrin untuk memilih.
        </p>
      )}
      <div className="wh-pilihan">
        <button ref={utama} type="button" className="wh-btn wh-btn--primary" onClick={() => pergi(RUMAH)}>
          Balik ke bilik sewa
        </button>
        <button type="button" className="wh-btn" onClick={() => pergi(BENGKEL)}>
          Pergi ke bengkel
        </button>
        <button type="button" className="wh-btn" onClick={() => pergi(geraiTerdekat(playerState.getPosition()))}>
          Singgah di gerai
        </button>
        <button type="button" className="wh-btn" onClick={() => pergi(null)}>
          Jalan-jalan
        </button>
      </div>
      <KadSimpan hariTamat={!semalam} />
      <AjakSokong hasil={{ hari: career.day + (semalam ? 0 : 1), parsel, hilang: r.hilang, denda: r.denda }} />
    </dialog>
  );
}
