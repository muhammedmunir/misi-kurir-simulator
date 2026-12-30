import { Ikon } from "@/components/Ikon";
import { PORTAL } from "@/lib/portal";
import { isProfileOpen } from "@/lib/profile-panel";
import { Rangka } from "@/malam/Rangka";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useRef } from "react";
import { lukisKad } from "./kad-stesen";
import { pilihStesen, useRadio } from "./radio";
import { STESEN, type Stesen, cariStesen } from "./stesen";
import "./radio.css";

const tutup = () => useRadio.setState({ buka: false });
const buka = () => {
  if (!isProfileOpen()) useRadio.setState({ buka: true });
};

const KEADAAN = {
  padam: "",
  sambung: "Menyambung...",
  main: "Sedang dimainkan",
  gagal: "Tidak dapat disambung. Tekan untuk cuba lagi",
};

/** Di sebelah butang pandangan pada telefon, dan dalam kad kelajuan pada komputer. */
export function ButangRadio(sifat: { sentuh?: boolean }) {
  return PORTAL ? null : <Butang {...sifat} />;
}

function Butang({ sentuh }: { sentuh?: boolean }) {
  const main = useRadio((s) => s.keadaan === "main");
  useEffect(() => {
    if (sentuh) return;
    const kekunci = (e: KeyboardEvent) => {
      if (e.code === "KeyR" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) buka();
    };
    window.addEventListener("keydown", kekunci);
    return () => window.removeEventListener("keydown", kekunci);
  }, [sentuh]);
  return (
    <button
      type="button"
      className={sentuh ? "touch-btn touch-btn--radio" : "hud-pandangan"}
      aria-label="Radio"
      aria-haspopup="true"
      aria-keyshortcuts={sentuh ? undefined : "r"}
      data-main={main || undefined}
      title={sentuh ? undefined : "Radio (R)"}
      onClick={buka}
    >
      <Ikon nama="radio" saiz={sentuh ? 24 : 20} />
      {!sentuh && <kbd>R</kbd>}
    </button>
  );
}

const SISI_KAD = 52;
function KadStesen({ stesen }: { stesen: Stesen }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const k = ref.current;
    const c = k?.getContext("2d");
    if (!k || !c) return;
    const sisi = Math.round(SISI_KAD * Math.min(3, window.devicePixelRatio || 1));
    k.width = sisi;
    k.height = sisi;
    lukisKad(c, stesen, 0, 0, sisi);
  }, [stesen]);
  return <canvas ref={ref} width={SISI_KAD} height={SISI_KAD} />;
}

export function PanelRadio() {
  const { stesen, keadaan, buka: terbuka } = useRadio();
  const senyap = useGameStateStore(
    ({ settings: s }) => !s.soundEnabled || s.musicVolume === 0 || (s.masterVolume ?? 0.8) === 0,
  );
  if (!terbuka) return null;
  const kini = cariStesen(stesen);
  return (
    <Rangka
      tajuk="Radio"
      anak={
        kini ? `${kini.nama}${KEADAAN[keadaan] && ` · ${KEADAAN[keadaan]}`}` : "Siaran langsung, guna internet anda"
      }
      onTutup={tutup}
      telefon
    >
      {senyap && <p className="wh-panel__note">Bunyi atau muzik ditutup dalam Tetapan, jadi radio tidak kedengaran.</p>}
      <ul className="radio">
        <li>
          <button type="button" aria-pressed={!kini} onClick={() => pilihStesen(null)}>
            <span className="radio__padam">
              <Ikon nama="radio" saiz={28} />
            </span>
            <strong>Tutup radio</strong>
            <small>Muzik permainan sahaja</small>
          </button>
        </li>
        {STESEN.map((s) => (
          <li key={s.id}>
            <button type="button" aria-pressed={s.id === stesen} onClick={() => pilihStesen(s.id)}>
              <KadStesen stesen={s} />
              <strong>{s.nama}</strong>
              <small>{(s.id === stesen && KEADAAN[keadaan]) || s.jenis}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="wh-panel__note">
        Radio berbunyi semasa anda berada di atas kenderaan, dan menggunakan kira-kira 20 hingga 60 MB sejam. Siaran dan
        lagu milik stesen masing-masing.
      </p>
    </Rangka>
  );
}
