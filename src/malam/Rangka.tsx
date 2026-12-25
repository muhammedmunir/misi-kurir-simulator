import { setProfileOpen } from "@/lib/profile-panel";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { useTempat } from "./tempat";

const tutup = () => useTempat.setState({ buka: null });

/** `telefon`: panel dilukis sebagai skrin telefon kurier. */
type Isi = {
  tajuk: string;
  anak?: ReactNode;
  bengkel?: boolean;
  telefon?: boolean;
  onTutup?: () => void;
  children: ReactNode;
};

/** Rangka panel tempat: fokus, Escape, dan kawalan pemain yang berhenti selagi panel terbuka. */
export function Rangka({ tajuk, anak, bengkel, telefon, onTutup = tutup, children }: Isi) {
  const id = useId();
  const butang = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const sebelum = document.activeElement;
    butang.current?.focus();
    setProfileOpen(true, id);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    window.addEventListener("keydown", esc);
    return () => {
      setProfileOpen(false, id);
      window.removeEventListener("keydown", esc);
      if (sebelum instanceof HTMLElement && sebelum.isConnected) sebelum.focus();
    };
  }, [onTutup, id]);
  return (
    <section
      className={`wh-panel ${telefon ? "wh-app" : "wh-station"} wh-tempat`}
      data-bengkel={bengkel}
      aria-labelledby={id}
    >
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title" id={id}>
            {tajuk}
          </h2>
          {anak && <p className="wh-panel__usage">{anak}</p>}
        </div>
        <button ref={butang} type="button" className="wh-btn wh-btn--ghost" onClick={onTutup}>
          Tutup
        </button>
      </header>
      {children}
    </section>
  );
}
