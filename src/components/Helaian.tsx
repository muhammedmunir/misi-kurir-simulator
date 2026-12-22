import { useEsc } from "@/lib/use-esc";
import { type ReactNode, useRef } from "react";
import { Ikon } from "./Ikon";

/** Helaian di kiri skrin menu; dunia kekal kelihatan di sebelahnya. */
export function Helaian({
  tajuk,
  kelas = "",
  mati,
  onKembali,
  children,
}: { tajuk: string; kelas?: string; mati?: boolean; onKembali: () => void; children: ReactNode }) {
  const skrin = useRef<HTMLElement>(null);
  // Dialog pengesahan di dalam helaian menutup dirinya sendiri dahulu.
  useEsc(mati ? null : () => skrin.current?.querySelector("dialog[open]") || onKembali());
  return (
    <main ref={skrin} className="layar">
      <section className={`helaian ${kelas}`} aria-label={tajuk}>
        <header className="helaian__kepala">
          <button type="button" className="butang-ikon" aria-label="Kembali" disabled={mati} onClick={onKembali}>
            <Ikon nama="kembali" />
          </button>
          <h2>{tajuk}</h2>
        </header>
        <div className="helaian__isi">{children}</div>
      </section>
    </main>
  );
}
