import { Ikon } from "@/components/Ikon";
import { useOnline } from "@/lib/online-client";
import { Rangka } from "@/malam/Rangka";
import { ISYARAT } from "@/online/protocol";
import { useState } from "react";
import { adaBandar, ajakWhatsApp, isyaratBandar, pautanBandar, useBandar } from "./bandar";
import "./bandar.css";

const tutup = () => useBandar.setState({ buka: false });

/** Hanya bagi pemain yang memilih bandar awam. */
export function ButangBandar({ disabled }: { disabled: boolean }) {
  const awam = useBandar((s) => s.pilihan === "awam");
  const bil = useOnline((s) => s.players.length);
  if (!awam || !adaBandar()) return null;
  return (
    <button type="button" title="Bandar" disabled={disabled} onClick={() => useBandar.setState({ buka: true })}>
      <Ikon nama="ramai" />
      <span>{bil > 1 ? `Bandar (${bil})` : "Bandar"}</span>
    </button>
  );
}

export function NotisBandar() {
  const berita = useBandar((s) => s.berita);
  return berita && <output className="notis">{berita}</output>;
}

function Ajak({ kod }: { kod: string }) {
  const [disalin, setDisalin] = useState(false);
  return (
    <div className="bandar__ajak">
      <a className="wh-btn wh-btn--primary" href={ajakWhatsApp(kod)} target="_blank" rel="noopener noreferrer">
        Ajak kawan melalui WhatsApp
      </a>
      <button
        type="button"
        className="wh-btn"
        onClick={() =>
          navigator.clipboard?.writeText(pautanBandar(kod)).then(
            () => setDisalin(true),
            () => {},
          )
        }
      >
        {disalin ? "Pautan disalin" : "Salin pautan"}
      </button>
    </div>
  );
}

export function PanelBandar() {
  const { buka, keadaan } = useBandar();
  const { players, you, code } = useOnline();
  if (!buka) return null;
  const lain = players.filter((p) => p.id !== you);
  return (
    <Rangka
      tajuk="Bandar"
      anak={
        keadaan !== "dalam"
          ? "Belum bersambung. Permainan anda tetap berjalan."
          : lain.length
            ? `${players.length} pemain di bandar ini`
            : "Anda seorang di bandar ini sekarang"
      }
      onTutup={tutup}
      telefon
    >
      {lain.length > 0 && (
        <>
          <ul className="bandar__pemain" aria-label="Pemain di bandar">
            {lain.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>
                {p.lv && <span>Lv.{p.lv}</span>}
              </li>
            ))}
          </ul>
          <h3 className="bandar__tajuk">Hantar isyarat</h3>
          <div className="bandar__isyarat">
            {ISYARAT.map((teks, k) => (
              <button
                key={teks}
                type="button"
                className="wh-btn"
                onClick={() => {
                  isyaratBandar(k);
                  tutup();
                }}
              >
                {teks}
              </button>
            ))}
          </div>
        </>
      )}
      {code && <Ajak kod={code} />}
      <p className="wh-panel__note">
        Wang, parsel dan kemajuan anda tidak dikongsi. Untuk bermain bersendirian, tutup Bandar awam dalam Tetapan.
      </p>
    </Rangka>
  );
}
