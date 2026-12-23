import { isMissionComplete } from "@/career/missions";
import { pendingCargo } from "@/lib/delivery-system";
import { setProfileOpen } from "@/lib/profile-panel";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { BUKA, type Syif, syif } from "@/world/waktu-kerja";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const useSyif = () => useGameStateStore((s) => syif(s.worldMinutes));

export function CipSyif() {
  return useSyif() === "malam" ? <p className="hud-syif">Syif malam, bayaran +50%</p> : null;
}

const teks = (kini: Syif, online?: boolean): string =>
  kini === "akhir"
    ? "Tinggal 1 jam waktu kerja. Kebanyakan alamat tutup pukul 9 malam."
    : kini === "siang"
      ? "Pukul 8 pagi. Semua alamat sudah buka."
      : online
        ? "Syif malam bermula. Kedai dan klinik masih menerima, dengan bayaran +50%."
        : "Waktu kerja tamat. Tekan Tamat kerja, atau terus dengan syif malam.";

/** Diumumkan hanya apabila waktu bertukar semasa bermain, bukan sebaik simpanan dimuat. */
export function NotisSyif({ online }: { online?: boolean }) {
  const kini = useSyif();
  const lama = useRef(kini);
  const [papar, setPapar] = useState<Syif>();
  useEffect(() => {
    if (lama.current === kini) return;
    lama.current = kini;
    setPapar(kini);
    const id = window.setTimeout(() => setPapar(undefined), 8000);
    return () => window.clearTimeout(id);
  }, [kini]);
  return papar ? <output className="notis">{teks(papar, online)}</output> : null;
}

/** Dalam aliran notis, supaya tidak bertindih dengan papan arah atau peta mini pada sebarang saiz skrin. */
export function ButangTamat({ onBuka }: { onBuka: () => void }) {
  return useSyif() === "malam" ? (
    <button type="button" className="hud-tamat" onClick={onBuka}>
      Tamat kerja
    </button>
  ) : null;
}

/** Solo sahaja: ringkasan hari, kemudian terus ke pagi atau berjalan-jalan. */
export function TamatKerja({ buka, setBuka }: { buka: boolean; setBuka: (buka: boolean) => void }) {
  const malam = useSyif() === "malam";
  const career = useGameStateStore((s) => s.career);
  const lepasTengahMalam = useGameStateStore((s) => s.worldMinutes < BUKA);
  const baki = useDeliveryStore((s) => pendingCargo(s.session).length);
  const [pagi, setPagi] = useState(false);
  const utama = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!buka) return;
    setProfileOpen(true);
    utama.current?.focus();
    const tutup = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    window.addEventListener("keydown", tutup);
    return () => {
      setProfileOpen(false);
      window.removeEventListener("keydown", tutup);
    };
  }, [buka, setBuka]);
  useEffect(() => {
    if (!pagi) return;
    const id = window.setTimeout(() => setPagi(false), 1800);
    return () => window.clearTimeout(id);
  }, [pagi]);

  if (pagi)
    // Di luar HUD supaya peta mini dan papan arah turut dilindungi.
    return createPortal(
      <output className="tirai-pagi">
        <b>Hari {career.day + 1}</b>
        <span>8:00 pagi</span>
      </output>,
      document.body,
    );
  if (!malam || !buka) return null;
  const semalam = lepasTengahMalam ? career.semalam : undefined;
  const parsel = (career.today ?? 0) + (semalam?.today ?? 0);
  const wang = (career.earned ?? 0) + (semalam?.earned ?? 0);
  return (
    <dialog open className="wh-panel wh-summary" style={{ pointerEvents: "auto" }} aria-labelledby="tamat-tajuk">
      <h2 id="tamat-tajuk" className="wh-panel__title">
        Kerja hari {career.day + (semalam ? 0 : 1)} selesai
      </h2>
      <p className="wh-summary__upah">
        <span>Pendapatan</span>
        <strong>{formatRinggit(wang)}</strong>
      </p>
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
      </dl>
      {baki > 0 && (
        <p className="wh-panel__note">
          {baki} parsel belum dihantar. Parsel itu kekal bersama anda dan boleh dihantar esok pagi tanpa denda.
        </p>
      )}
      <button
        ref={utama}
        type="button"
        className="wh-btn wh-btn--primary wh-summary__btn"
        onClick={() => {
          useGameStateStore.getState().tidurKePagi();
          setBuka(false);
          setPagi(true);
          void saveNow(saveBackends.current, Date.now());
        }}
      >
        Terus ke 8 pagi
      </button>
      <button type="button" className="wh-btn wh-btn--wide" onClick={() => setBuka(false)}>
        Sambung bermain malam ini
      </button>
    </dialog>
  );
}
