import { type PapanCabaran, hariCabaran, petiHari } from "@/bersama/cabaran";
import { kunciCiri } from "@/career/ciri";
import { Ikon } from "@/components/Ikon";
import { setProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { telefonBuka } from "@/store/telefon-buka";
import { useBonus, useTutorial } from "@/tutorial/simpanan";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ahliPapan,
  ambilPapanLumba,
  batalLumba,
  formatMasa,
  halangLumba,
  mulaLumba,
  rekodHariIni,
  useLumba,
} from "./lumba";
import "./lumba.css";

const tutup = () =>
  useLumba.setState((s) => (s.fasa === "tamat" ? { buka: false, fasa: "tiada", papan: null } : { buka: false }));

/** Butang di bar atas selepas bonus diambil, selagi lumba hari ini belum disiapkan. */
export function ButangLumba({ disabled }: { disabled: boolean }) {
  const bonus = useBonus((s) => s.ada);
  const belajar = useTutorial((s) => !s.selesai);
  const fasa = useLumba((s) => s.fasa);
  const lapang = useDeliveryStore((s) => s.session.phase === "idle");
  const kunci = useGameStateStore((s) => kunciCiri(s.player, "lumba"));
  if (kunci || bonus || belajar || !lapang || fasa !== "tiada" || rekodHariIni() !== null) return null;
  return (
    <button type="button" title="Lumba Risalah" disabled={disabled} onClick={() => useLumba.setState({ buka: true })}>
      <Ikon nama="piala" />
      <span>Lumba</span>
    </button>
  );
}

function Papan({ papan }: { papan: PapanCabaran }) {
  if (!papan.atas.length)
    return <p className="wh-panel__note">Belum ada masa hari ini. Tempat pertama masih kosong.</p>;
  const { saya } = papan;
  const atas = papan.atas.slice(0, 5);
  const sayaDiAtas = saya ? atas.findIndex((s) => s.nama === saya.nama && s.ms === saya.ms) : -1;
  return (
    <ol className="lumba__papan">
      {atas.map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: nama boleh berulang; senarai diganti sepenuhnya
        <li key={i} data-saya={i === sayaDiAtas || undefined}>
          <span>{atas.findIndex((a) => a.ms === s.ms) + 1}</span>
          <span>{s.nama}</span>
          <span>{formatMasa(s.ms)}</span>
        </li>
      ))}
      {saya && sayaDiAtas < 0 && (
        <li data-saya>
          <span>{saya.tempat}</span>
          <span>{saya.nama}</span>
          <span>{formatMasa(saya.ms)}</span>
        </li>
      )}
    </ol>
  );
}

export function PanelLumba() {
  const { fasa, ms, rekodBaharu, papan: hasil } = useLumba();
  const tamat = fasa === "tamat";
  const [dibaca, setDibaca] = useState<PapanCabaran | null>(null);
  const utama = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    setProfileOpen(true, "lumba");
    telefonBuka.bil++;
    utama.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    window.addEventListener("keydown", esc);
    return () => {
      setProfileOpen(false, "lumba");
      telefonBuka.bil--;
      window.removeEventListener("keydown", esc);
    };
  }, []);
  useEffect(() => {
    if (tamat) return;
    let hidup = true;
    void ambilPapanLumba().then((p) => hidup && setDibaca(p));
    return () => {
      hidup = false;
    };
  }, [tamat]);
  const rekod = rekodHariIni();
  const papan = tamat ? (typeof hasil === "object" ? hasil : null) : dibaca;
  const halang = halangLumba();
  return (
    <dialog
      open
      className="wh-panel wh-tempat wh-app lumba"
      style={{ pointerEvents: "auto" }}
      aria-labelledby="lumba-tajuk"
    >
      <header className="wh-panel__head">
        <h2 id="lumba-tajuk" className="wh-panel__title">
          Lumba Risalah
        </h2>
        <button type="button" className="wh-btn wh-btn--ghost" onClick={tutup}>
          Tutup
        </button>
      </header>
      <div className="wh-isi">
        {tamat ? (
          <p className="wh-summary__upah">
            <span>{rekodBaharu ? "Masa terbaik anda hari ini" : "Masa larian ini"}</span>
            <strong>{formatMasa(ms)}</strong>
          </p>
        ) : (
          <div className="lumba__syarat">
            <p>
              Naik basikal, lalu di lima peti surat, kemudian balik ke gudang. Susunannya anda pilih. Laluan hari ini
              sama untuk semua pemain dan bertukar pada tengah malam.
            </p>
            <p className="wh-panel__note">
              {petiHari(hariCabaran(Date.now()))
                .map((p) => p.nama)
                .join(", ")}
              .
            </p>
          </div>
        )}
        {(!tamat || !rekodBaharu) && rekod !== null && (
          <p className="wh-panel__note">Masa terbaik anda hari ini: {formatMasa(rekod)}</p>
        )}
        {hasil === "menghantar" && <output className="wh-panel__note">Merekodkan masa anda…</output>}
        {hasil === "luar" && ahliPapan() && (
          <p className="wh-panel__note">Masa ini tidak sampai ke papan. Ia disimpan pada peranti anda sahaja.</p>
        )}
        {!ahliPapan() && (
          <p className="wh-panel__note">
            Untuk bersaing dengan pemain lain, sertai Papan pendahulu di menu utama. Tanpanya, masa disimpan pada
            peranti anda sahaja.
          </p>
        )}
        {papan && <Papan papan={papan} />}
        {halang && <p className="wh-panel__msg">{halang}</p>}
        <div className="wh-pilihan lumba__pilihan">
          <button
            ref={utama}
            type="button"
            className="wh-btn wh-btn--primary"
            disabled={halang !== null || hasil === "menghantar"}
            onClick={() => void mulaLumba()}
          >
            {tamat || rekod !== null ? "Lumba sekali lagi" : "Mula lumba"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** Menggantikan kad tugasan sepanjang lumba. Jam ditulis terus ke DOM supaya HUD tidak dilukis semula. */
export function KadLumba() {
  const { fasa, peti, siap, mula } = useLumba();
  const jam = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (fasa !== "lumba") return;
    const tulis = () => {
      if (jam.current) jam.current.textContent = formatMasa(performance.now() - mula);
    };
    tulis();
    const id = window.setInterval(tulis, 100);
    return () => window.clearInterval(id);
  }, [fasa, mula]);
  return (
    <div className="hud-bottom__task lumba-kad" data-aktif>
      <p className="hud-bottom__kira">
        <Ikon nama="piala" saiz={18} />
        <span role="timer" aria-label="Masa lumba" ref={jam}>
          0:00.0
        </span>
      </p>
      <p>{siap.length < peti.length ? `${siap.length} / ${peti.length} peti surat` : "Balik ke gudang"}</p>
      <button type="button" className="lumba-kad__batal" onClick={batalLumba}>
        Batal
      </button>
    </div>
  );
}

export function KiraanLumba() {
  const { fasa, mula } = useLumba();
  return <Kiraan fasa={fasa} mula={mula} />;
}

/** "Sedia", 3, 2, 1 di tengah skrin. Dikongsi dengan cabaran pendek. */
export function Kiraan({ fasa, mula }: { fasa: string; mula: number }) {
  const [saat, setSaat] = useState(3);
  useEffect(() => {
    if (fasa !== "kira") return;
    const kira = () => setSaat(Math.max(1, Math.ceil((mula - performance.now()) / 1000)));
    kira();
    const id = window.setInterval(kira, 50);
    return () => window.clearInterval(id);
  }, [fasa, mula]);
  if (fasa !== "sedia" && fasa !== "kira") return null;
  return (
    <output className="lumba-kira" key={saat} style={{ "--saat": saat } as CSSProperties}>
      {fasa === "kira" ? saat : "Sedia"}
    </output>
  );
}
