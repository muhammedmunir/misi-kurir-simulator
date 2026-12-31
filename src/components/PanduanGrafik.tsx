import { type SebabRingan, TELEFON } from "@/components/3d/rupa";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PANDUAN, type Pelayar, kenalPelayar } from "./pelayar";
import "./courier-look.css";
import "./panduan-grafik.css";

export function Kotak({ tajuk, onTutup, children }: { tajuk: string; onTutup: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  return createPortal(
    <dialog ref={dialog} className="replace-confirm panduan" aria-labelledby="panduan-tajuk" onClose={onTutup}>
      <h2 id="panduan-tajuk">{tajuk}</h2>
      {children}
    </dialog>,
    document.body,
  );
}

const AMARAN: Record<NonNullable<SebabRingan>, string> = {
  perisian:
    "Pelayar ini tidak memakai kad grafik, jadi Realistik akan sangat tersekat. Hidupkan kad grafik dahulu, kemudian Automatik akan memilih rupa yang sesuai.",
  telefon:
    "Telefon atau tablet ini mungkin tidak cukup kuat untuk Realistik. Memorinya boleh habis sehingga peranti tergantung atau pelayar tertutup sendiri.",
  lambat: "Realistik tersekat kali terakhir dicuba pada peranti ini, dan mungkin tersekat lagi.",
};

/** Pemain boleh meneruskan, tetapi hanya selepas tahu akibatnya. */
export function AmaranRealistik({
  sebab,
  onBatal,
  onPanduan,
  onTerus,
}: { sebab: NonNullable<SebabRingan>; onBatal: () => void; onPanduan: () => void; onTerus: () => void }) {
  return (
    <Kotak tajuk="Guna Realistik pada peranti ini?" onTutup={onBatal}>
      <p>{AMARAN[sebab]}</p>
      <p>Jika tersekat semasa memuat, tekan "Guna rupa ringan". Dalam permainan, pilih Automatik dalam Tetapan.</p>
      <div className="replace-confirm__actions">
        <button type="button" className="wh-btn wh-btn--primary" onClick={onBatal}>
          Batal
        </button>
        <button type="button" className="wh-btn" onClick={onTerus}>
          Guna juga
        </button>
        {!TELEFON && (
          <button type="button" className="wh-btn wh-btn--sunyi" onClick={onPanduan}>
            Cara hidupkan kad grafik
          </button>
        )}
      </div>
    </Kotak>
  );
}

/** Halaman web tidak boleh membuka alamat tetapan pelayar, jadi alamat itu disalin. */
function Alamat({ alamat }: { alamat: string }) {
  const [disalin, setDisalin] = useState(false);
  return (
    <li>
      Buka tab baharu dan taip alamat ini:
      <span className="panduan__alamat">
        <code>{alamat}</code>
        <button
          type="button"
          className="wh-btn"
          onClick={() =>
            navigator.clipboard?.writeText(alamat).then(
              () => setDisalin(true),
              () => {},
            )
          }
        >
          {disalin ? "Disalin" : "Salin"}
        </button>
      </span>
    </li>
  );
}

export function PanduanGrafik({ onTutup }: { onTutup: () => void }) {
  const [pelayar, setPelayar] = useState<Pelayar>(() => kenalPelayar(navigator.userAgent, "brave" in navigator));
  const { alamat, langkah } = PANDUAN[pelayar];
  return (
    <Kotak tajuk="Hidupkan kad grafik" onTutup={onTutup}>
      <label className="panduan__pilih">
        <span>Pelayar</span>
        <select value={pelayar} onChange={(e) => setPelayar(e.target.value as Pelayar)}>
          {Object.entries(PANDUAN).map(([id, { nama }]) => (
            <option key={id} value={id}>
              {nama}
            </option>
          ))}
        </select>
      </label>
      <ol>
        {alamat && <Alamat key={alamat} alamat={alamat} />}
        {langkah.map((l) => (
          <li key={l}>{l}</li>
        ))}
        <li>Buka semula permainan ini.</li>
      </ol>
      <details>
        <summary>Komputer riba dengan dua kad grafik</summary>
        <ol>
          <li>Dalam Windows, buka Settings, System, Display, Graphics.</li>
          <li>Pilih pelayar anda, kemudian Options.</li>
          <li>Pilih "High performance" dan simpan.</li>
          <li>Tutup dan buka semula pelayar.</li>
        </ol>
      </details>
      <p>Masih tersekat? Kemas kini pemacu kad grafik, atau cuba peranti lain.</p>
      <div className="replace-confirm__actions">
        <button type="button" className="wh-btn wh-btn--primary" onClick={onTutup}>
          Tutup
        </button>
      </div>
    </Kotak>
  );
}
