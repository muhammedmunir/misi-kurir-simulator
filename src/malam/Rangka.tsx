import { setProfileOpen } from "@/lib/profile-panel";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { useTempat } from "./tempat";

const tutup = () => useTempat.setState({ buka: null });

/** Rangka panel tempat: fokus, Escape, dan kawalan pemain yang berhenti selagi panel terbuka. */
export function Rangka({ tajuk, anak, children }: { tajuk: string; anak?: ReactNode; children: ReactNode }) {
  const id = useId();
  const butang = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const sebelum = document.activeElement;
    butang.current?.focus();
    setProfileOpen(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
    };
    window.addEventListener("keydown", esc);
    return () => {
      setProfileOpen(false);
      window.removeEventListener("keydown", esc);
      if (sebelum instanceof HTMLElement && sebelum.isConnected) sebelum.focus();
    };
  }, []);
  return (
    <section className="wh-panel wh-station wh-tempat" aria-labelledby={id}>
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title" id={id}>
            {tajuk}
          </h2>
          {anak && <p className="wh-panel__usage">{anak}</p>}
        </div>
        <button ref={butang} type="button" className="wh-btn wh-btn--ghost" onClick={tutup}>
          Tutup
        </button>
      </header>
      {children}
    </section>
  );
}
