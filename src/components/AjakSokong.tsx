import { JEDA_AJAK, JEDA_JAWAB, alamatSokongan, bolehAjak, tangguhAjakan } from "@/lib/sokongan";
import { useEffect, useState } from "react";

/** Ajakan kecil dalam ringkasan hari yang baik. Tidak menghalang butang lain dan tidak memberi kelebihan. */
export function AjakSokong({ hasil }: { hasil: Parameters<typeof bolehAjak>[0] }) {
  const alamat = alamatSokongan();
  // Diputuskan sekali semasa ringkasan dibuka, supaya ia tidak hilang sebaik dicatat sebagai dipaparkan.
  const [papar, setPapar] = useState(() => alamat !== null && bolehAjak(hasil, Date.now()));
  useEffect(() => {
    if (papar) tangguhAjakan(JEDA_AJAK, Date.now());
  }, [papar]);
  if (!papar || !alamat) return null;
  const jawab = () => {
    tangguhAjakan(JEDA_JAWAB, Date.now());
    setPapar(false);
  };
  return (
    <aside className="ajak-sokong" aria-label="Sokong permainan ini">
      <p>Permainan ini percuma. Jika anda suka, belanja pembuatnya secawan kopi.</p>
      <div>
        <a className="wh-btn" href={alamat} target="_blank" rel="noreferrer noopener" onClick={jawab}>
          Belanja kopi
        </a>
        <button type="button" className="wh-btn wh-btn--ghost" onClick={jawab}>
          Tidak sekarang
        </button>
      </div>
    </aside>
  );
}
