import { playerState } from "@/components/3d/PlayerController";
import { cameraOrbit, resetCameraOrbit } from "@/components/3d/camera-orbit";
import { RUPA_BAHARU, TELEFON_JIMAT } from "@/components/3d/rupa";
import { Ikon } from "@/components/Ikon";
import { alamatLaman, kongsiFail } from "@/lib/kad-hasil";
import { useEsc } from "@/lib/use-esc";
import { useModFoto } from "@/store/mod-foto";
import { SUDUT_FOTO, catatSudut, sudutDi, sudutDirakam } from "@/world/sudut-foto";
import { useEffect, useMemo, useRef, useState } from "react";
import { bingkaiSudut, bukaFoto, tangkapFoto, tutupFoto } from "./mod-foto";
import "./foto.css";

const NOTA = { dikongsi: "Gambar dikongsi", disimpan: "Gambar disimpan dalam muat turun", batal: "" };
/** Satu tekanan anak panah memusingkan kamera kira-kira enam darjah. */
const PUSING = 0.1;
const KEKUNCI: Record<string, () => void> = {
  ArrowLeft: () => {
    cameraOrbit.turn -= PUSING;
  },
  ArrowRight: () => {
    cameraOrbit.turn += PUSING;
  },
  ArrowUp: () => {
    cameraOrbit.pitch = Math.min(0.95, cameraOrbit.pitch + PUSING / 2);
  },
  ArrowDown: () => {
    cameraOrbit.pitch = Math.max(-0.42, cameraOrbit.pitch - PUSING / 2);
  },
};

export function ButangKamera({ disabled }: { disabled?: boolean }) {
  return (
    <button type="button" title="Kamera" disabled={disabled} onClick={bukaFoto}>
      <Ikon nama="kamera" />
      <span>Kamera</span>
    </button>
  );
}

export function ModFoto() {
  const aktif = useModFoto((s) => s.aktif);
  useEffect(() => tutupFoto, []);
  return aktif ? <Pemidang /> : null;
}

function Pemidang() {
  const { hadap, kabur, fail } = useModFoto();
  const [nota, setNota] = useState("");
  const [kaki] = useState(() => playerState.isOnFoot());
  const petik = useRef<HTMLButtonElement>(null);
  const url = useMemo(() => fail && URL.createObjectURL(fail), [fail]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const [dirakam, setDirakam] = useState(0);
  const [sudut] = useState(() => (kaki ? sudutDi(playerState.getPosition()) : undefined));
  useEffect(() => {
    if (sudut) bingkaiSudut(sudut);
    return resetCameraOrbit;
  }, [sudut]);
  useEffect(() => {
    if (!fail || !sudut) return;
    catatSudut(sudut.id);
    setDirakam(sudutDirakam().length);
  }, [fail, sudut]);
  useEffect(() => {
    if (fail) return;
    petik.current?.focus();
    const tekan = (e: KeyboardEvent) => {
      const buat = KEKUNCI[e.code];
      if (!buat) return;
      e.preventDefault();
      buat();
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [fail]);
  const semula = () => {
    setNota("");
    useModFoto.setState({ fail: null });
  };
  useEsc(fail ? semula : tutupFoto);

  if (fail && url)
    return (
      <section className="mod-foto mod-foto--siap" aria-label="Gambar siap">
        <img src={url} alt="Gambar yang baru diambil" />
        <div className="mod-foto__pilih">
          <button
            type="button"
            className="wh-btn wh-btn--primary"
            onClick={() =>
              void kongsiFail(fail, `Main Misi Kurir percuma: https://${alamatLaman()}`).then((r) => setNota(NOTA[r]))
            }
          >
            Kongsi gambar
          </button>
          <button type="button" className="wh-btn" onClick={semula}>
            Ambil lagi
          </button>
          <button type="button" className="wh-btn" onClick={tutupFoto}>
            Sambung bermain
          </button>
          <output>
            {nota || (sudut && dirakam > 0 && `${sudut.nama} dirakam: ${dirakam} daripada ${SUDUT_FOTO.length} sudut`)}
          </output>
        </div>
      </section>
    );

  return (
    <section className="mod-foto" aria-label="Kamera">
      <button type="button" className="mod-foto__tutup" aria-label="Tutup kamera" onClick={tutupFoto}>
        <Ikon nama="tutup" />
      </button>
      <p className="mod-foto__petua">Seret untuk pusing. Cubit atau tatal untuk zum.</p>
      <div className="mod-foto__gaya">
        {kaki && (
          <button type="button" aria-pressed={hadap} onClick={() => useModFoto.setState({ hadap: !hadap })}>
            Pandang kamera
          </button>
        )}
        {kaki && RUPA_BAHARU && (
          <button type="button" onClick={() => useModFoto.setState({ lambai: performance.now() })}>
            Lambai
          </button>
        )}
        {RUPA_BAHARU && !TELEFON_JIMAT && (
          <button type="button" aria-pressed={kabur} onClick={() => useModFoto.setState({ kabur: !kabur })}>
            Latar kabur
          </button>
        )}
      </div>
      <button ref={petik} type="button" className="mod-foto__petik" aria-label="Ambil gambar" onClick={tangkapFoto}>
        <Ikon nama="kamera" saiz={30} />
      </button>
    </section>
  );
}
