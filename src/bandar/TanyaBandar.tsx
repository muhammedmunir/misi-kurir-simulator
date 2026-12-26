import { Pautan } from "@/components/Pautan";
import { cleanName, errorText } from "@/online/protocol";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { kodJemputan, pilihBandar, useBandar } from "./bandar";
import "@/components/courier-look.css";
import "./bandar.css";

function Dialog({ nama: asal, selesai }: { nama: string; selesai: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tajuk = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [nama, setNama] = useState(asal);
  const [ralat, setRalat] = useState("");
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    // Fokus asal dialog ialah medan nama, yang membuka papan kekunci telefon di atas butangnya.
    tajuk.current?.focus();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="replace-confirm tanya-bandar"
      aria-labelledby="tanya-bandar"
      // Escape: bermain bersendirian kali ini, dan soalan dikemukakan semula lain kali.
      onCancel={(e) => {
        e.preventDefault();
        selesai();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const bersih = cleanName(nama);
          if (!bersih) {
            setRalat(errorText("nama"));
            input.current?.focus();
            return;
          }
          pilihBandar("awam", bersih);
          selesai();
        }}
      >
        <h2 id="tanya-bandar" ref={tajuk} tabIndex={-1}>
          {kodJemputan() ? "Kawan anda menunggu di bandar" : "Main bersama pemain lain?"}
        </h2>
        <p>
          Permainan dan kemajuan anda tetap sama. Pemain lain cuma nampak nama samaran, watak, tahap dan kenderaan anda
          di jalan.
        </p>
        <label>
          Nama samaran
          <input
            ref={input}
            value={nama}
            maxLength={16}
            autoComplete="nickname"
            aria-invalid={ralat ? true : undefined}
            aria-describedby="tanya-bandar-nota"
            onChange={(e) => {
              setNama(e.target.value);
              setRalat("");
            }}
          />
          <small id="tanya-bandar-nota" role={ralat ? "alert" : undefined}>
            {ralat || "Jangan guna nama penuh anda."}
          </small>
        </label>
        <p>
          Dengan masuk, anda bersetuju dengan <Pautan ke="terma">Terma Penggunaan</Pautan> dan{" "}
          <Pautan ke="privasi">Dasar Privasi</Pautan>.
        </p>
        <div className="replace-confirm__actions">
          <button
            type="button"
            className="wh-btn"
            onClick={() => {
              pilihBandar("sendiri");
              selesai();
            }}
          >
            Main bersendirian
          </button>
          <button type="submit" className="wh-btn wh-btn--primary">
            Masuk bandar
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

export function TanyaBandar() {
  const tanya = useBandar((s) => s.tanya);
  return tanya && <Dialog {...tanya} />;
}
