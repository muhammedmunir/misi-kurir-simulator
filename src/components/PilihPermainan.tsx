import type { RingkasPermainan } from "@/bersama/awan";
import { useAwan } from "@/lib/awan";
import { bukaPermainanAkaun, simpanPermainanPeranti } from "@/lib/awan-urus";
import { formatRinggit } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./courier-look.css";
import "./akaun.css";

export const waktuSimpan = (pada: number) =>
  new Date(pada).toLocaleString("ms-MY", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type Pilihan = "akaun" | "peranti";

function Slip({
  asal,
  permainan,
  terbaharu,
  butang,
  sibuk,
  onPilih,
}: {
  asal: string;
  permainan: RingkasPermainan;
  terbaharu: boolean;
  butang: string;
  sibuk: boolean;
  onPilih: () => void;
}) {
  return (
    <section className="pilih-permainan__slip" aria-label={asal}>
      <h3>{asal}</h3>
      <strong>{permainan.nama}</strong>
      <p className="pilih-permainan__butir">
        <span>
          Hari {permainan.hari + 1}, tahap {permainan.tahap}
        </span>
        <span>{formatRinggit(permainan.wang)}</span>
      </p>
      <p className="pilih-permainan__masa">
        {waktuSimpan(permainan.pada)}
        {terbaharu && <b> Terbaharu</b>}
      </p>
      <button
        type="button"
        className={`wh-btn wh-btn--wide${terbaharu ? " wh-btn--primary" : ""}`}
        disabled={sibuk}
        onClick={onPilih}
      >
        {butang}
      </button>
    </section>
  );
}

/** Dua permainan, satu akaun. Tiada yang diganti sehingga pemain memilih. */
export function PilihPermainan({
  akaun,
  peranti,
  serumpun,
  sibuk,
  ralat,
  onPilih,
  onNanti,
}: {
  akaun: RingkasPermainan;
  peranti: RingkasPermainan;
  serumpun: boolean;
  sibuk: boolean;
  ralat?: string;
  onPilih: (pilihan: Pilihan) => void;
  onNanti: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tajuk = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    // Fokus asal ialah butang pertama, yang menggantikan sebuah permainan.
    tajuk.current?.focus();
  }, []);
  const akaunBaharu = akaun.pada >= peranti.pada;
  return createPortal(
    <dialog
      ref={dialog}
      className="replace-confirm pilih-permainan"
      aria-labelledby="pilih-permainan"
      aria-describedby="pilih-permainan-isi"
      onCancel={(e) => {
        e.preventDefault();
        if (!sibuk) onNanti();
      }}
    >
      <h2 id="pilih-permainan" ref={tajuk} tabIndex={-1}>
        Permainan mana yang mahu disambung?
      </h2>
      <p id="pilih-permainan-isi">
        Yang tidak dipilih disimpan pada peranti ini selama 30 hari. Buka semula di Profil jika anda berubah fikiran.
        {!serumpun && " Wang, tahap dan kenderaan dalam akaun kekal walaupun anda memilih peranti ini."}
      </p>
      <div className="pilih-permainan__dua">
        <Slip
          asal="Akaun Google"
          permainan={akaun}
          terbaharu={akaunBaharu}
          butang="Buka dari Google"
          sibuk={sibuk}
          onPilih={() => onPilih("akaun")}
        />
        <Slip
          asal="Peranti ini"
          permainan={peranti}
          terbaharu={!akaunBaharu}
          butang="Simpan yang ini"
          sibuk={sibuk}
          onPilih={() => onPilih("peranti")}
        />
      </div>
      {ralat && <p role="alert">{ralat}</p>}
      <button type="button" className="wh-btn wh-btn--ghost wh-btn--wide" disabled={sibuk} onClick={onNanti}>
        Putuskan kemudian
      </button>
    </dialog>,
    document.body,
  );
}

/** Dibuka sendiri apabila akaun dan peranti memegang permainan berlainan; boleh ditangguhkan. */
export function PilihPermainanAwan({ onNanti, onSiap }: { onNanti: () => void; onSiap?: (dibuka: boolean) => void }) {
  const konflik = useAwan((s) => s.konflik);
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState<string>();
  if (!konflik) return null;
  return (
    <PilihPermainan
      akaun={konflik.ringkas}
      peranti={konflik.peranti}
      serumpun={konflik.serumpun}
      sibuk={sibuk}
      ralat={ralat}
      onNanti={onNanti}
      onPilih={async (pilihan) => {
        setSibuk(true);
        if (pilihan === "akaun" && !(await bukaPermainanAkaun())) {
          setRalat("Permainan itu tidak dapat ditulis pada peranti ini. Tutup tab permainan lain dan cuba lagi.");
          setSibuk(false);
          return;
        }
        // Penghantaran yang gagal dicuba semula semasa bermain; pilihan pemain sudah direkodkan.
        if (pilihan === "peranti") await simpanPermainanPeranti();
        if (useAwan.getState().konflik) {
          setRalat("Permainan yang tidak dipilih tidak dapat disimpan dahulu. Kosongkan storan pelayar dan cuba lagi.");
          setSibuk(false);
          return;
        }
        setSibuk(false);
        onSiap?.(pilihan === "akaun");
      }}
    />
  );
}
