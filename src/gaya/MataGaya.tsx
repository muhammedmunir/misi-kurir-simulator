import { worldAudio } from "@/audio/sound";
import { useEffect } from "react";
import { type Aksi, HAD_KOMBO, MASA_KOMBO, useGaya } from "./gaya";
import "./gaya.css";

const NAMA: Record<Aksi, string> = { selit: "Selit kemas", selekoh: "Selekoh kemas", awal: "Sampai awal" };
const NOTA = [523, 587, 659, 784, 880];

/** Mata gaya semasa memandu: aksi terakhir, kombo, dan masa yang tinggal untuk menyambungnya. */
export function MataGaya() {
  const { aksi, kombo, berjalan, putus } = useGaya();
  const n = aksi?.n;
  // biome-ignore lint/correctness/useExhaustiveDependencies: satu nota bagi setiap aksi
  useEffect(() => {
    if (n) worldAudio()?.note(NOTA[Math.min(HAD_KOMBO, kombo) - 1], 0.16, 0.07);
  }, [n]);
  if (putus)
    return (
      <p className="gaya gaya--putus" aria-hidden="true">
        Kombo hilang
      </p>
    );
  if (!kombo || !aksi) return null;
  return (
    <p className="gaya" aria-hidden="true" key={aksi.n}>
      {kombo > 1 && <b>x{kombo}</b>}
      <span className="gaya__nama">{NAMA[aksi.jenis]}</span>
      <strong>{berjalan}</strong>
      <i style={{ animationDuration: `${MASA_KOMBO}s` }} />
    </p>
  );
}
