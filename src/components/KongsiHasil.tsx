import { type Hasil, buatKad, kongsiFail, teksHasil } from "@/lib/kad-hasil";
import { useCallback, useEffect, useState } from "react";

const NOTA = { dikongsi: "Gambar dikongsi", disimpan: "Gambar disimpan dalam muat turun", batal: "" };

/** Gambar disediakan lebih awal: menu kongsi telefon hanya dibuka serta-merta selepas butang ditekan. */
export function KongsiHasil({ hasil }: { hasil: Hasil }) {
  const { nama, hari, pendapatan, parsel, pangkat } = hasil;
  const buat = useCallback(
    () => buatKad({ nama, hari, pendapatan, parsel, pangkat }),
    [nama, hari, pendapatan, parsel, pangkat],
  );
  return <KongsiKad buat={buat} teks={teksHasil(hasil)} />;
}

/** `buat` mesti stabil: ia dipanggil semula apabila berubah. */
export function KongsiKad({ buat, teks }: { buat: () => Promise<File | null>; teks: string }) {
  const [fail, setFail] = useState<File | null>(null);
  const [nota, setNota] = useState("");
  useEffect(() => {
    let batal = false;
    void buat().then((f) => !batal && setFail(f));
    return () => {
      batal = true;
    };
  }, [buat]);
  return (
    <p className="kongsi-hasil">
      <button
        type="button"
        className="wh-btn"
        disabled={!fail}
        onClick={() => fail && void kongsiFail(fail, teks).then((r) => setNota(NOTA[r]))}
      >
        Kongsi hasil
      </button>
      <output>{nota}</output>
    </p>
  );
}
