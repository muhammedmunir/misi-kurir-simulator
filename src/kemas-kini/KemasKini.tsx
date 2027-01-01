import { Helaian } from "@/components/Helaian";
import { APP_VERSION } from "@/feedback/store";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useEffect } from "react";
import { SEJARAH, catatVersi } from "./versi";
import "./kemas-kini.css";

const tarikhPenuh = (t: string) =>
  new Date(`${t}T00:00:00`).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric" });

export function KemasKini() {
  useEffect(() => catatVersi(APP_VERSION), []);
  return (
    <Helaian tajuk="Yang baharu" kelas="kertas" onKembali={() => useSceneStore.getState().navigate(Scene.SETTINGS)}>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: senarai panjang mesti boleh ditatal dengan papan kekunci */}
      <ol className="kemas-kini" tabIndex={0} aria-label="Sejarah kemas kini">
        {SEJARAH.map(({ versi, tarikh, isi }) => (
          <li key={versi}>
            <h3>
              {versi}
              {tarikh && <time dateTime={tarikh}>{tarikhPenuh(tarikh)}</time>}
            </h3>
            <ul>
              {isi.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Helaian>
  );
}
