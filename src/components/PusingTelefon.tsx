import { bolehKunci, kunciMelintang } from "@/lib/skrin-melintang";
import "./pusing-telefon.css";

export function PusingTelefon() {
  return (
    <section className="pusing" role="alert" aria-labelledby="pusing-tajuk">
      <svg className="pusing__rajah" viewBox="0 0 132 100" aria-hidden="true">
        <rect className="pusing__tegak" x="8" y="6" width="42" height="78" rx="7" />
        <rect className="pusing__lintang" x="48" y="50" width="78" height="42" rx="7" />
        <path d="M64 14c18 0 32 9 37 25" />
        <path d="M91 32l11 9 6-13" />
      </svg>
      <h2 id="pusing-tajuk">Pusingkan telefon</h2>
      <p>Permainan ini dimainkan secara melintang supaya jalan, peta dan butang muat sepenuhnya.</p>
      {bolehKunci() && (
        <button type="button" className="wh-btn wh-btn--primary" onClick={kunciMelintang}>
          Pusingkan skrin
        </button>
      )}
      <small>Skrin tidak berpusing? Matikan kunci putaran pada telefon anda.</small>
    </section>
  );
}
