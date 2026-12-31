import { worldAudio } from "@/audio/sound";
import { useEffect, useState } from "react";
import { type Aksi, HAD_KOMBO, useGaya } from "./gaya";
import "./gaya.css";

const NAMA: Record<Aksi, string> = { selit: "Selit kemas", selekoh: "Selekoh kemas", awal: "Sampai awal" };
const NOTA = [523, 587, 659, 784, 880];

/** Cukup untuk sekali pandang; mata pemain milik jalan. */
const PAPAR_MS = 1600;

/** Kombo gaya semasa memandu. Satu selekoh biasa tidak disebut; hanya aksi yang disambung. */
export function MataGaya() {
  const { aksi, kombo, berjalan, putus } = useGaya();
  const n = kombo > 1 ? aksi?.n : undefined;
  const [luput, setLuput] = useState<number>();
  useEffect(() => {
    if (!n) return;
    const id = window.setTimeout(() => setLuput(n), PAPAR_MS);
    return () => window.clearTimeout(id);
  }, [n]);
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
  if (!n || !aksi || luput === n) return null;
  return (
    <p className="gaya" aria-hidden="true" key={aksi.n}>
      <b>x{kombo}</b>
      <span className="gaya__nama">{NAMA[aksi.jenis]}</span>
      <strong>{berjalan}</strong>
    </p>
  );
}
