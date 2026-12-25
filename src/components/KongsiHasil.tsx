import { type Hasil, buatKad, kongsiKad } from "@/lib/kad-hasil";
import { useEffect, useState } from "react";

const NOTA = { dikongsi: "Gambar dikongsi", disimpan: "Gambar disimpan dalam muat turun", batal: "" };

/** Gambar disediakan lebih awal: menu kongsi telefon hanya dibuka serta-merta selepas butang ditekan. */
export function KongsiHasil({ hasil }: { hasil: Hasil }) {
  const [fail, setFail] = useState<File | null>(null);
  const [nota, setNota] = useState("");
  const { nama, hari, pendapatan, parsel, pangkat } = hasil;
  useEffect(() => {
    let batal = false;
    void buatKad({ nama, hari, pendapatan, parsel, pangkat }).then((f) => !batal && setFail(f));
    return () => {
      batal = true;
    };
  }, [nama, hari, pendapatan, parsel, pangkat]);
  return (
    <p className="kongsi-hasil">
      <button
        type="button"
        className="wh-btn"
        disabled={!fail}
        onClick={() => fail && void kongsiKad(fail, hasil).then((r) => setNota(NOTA[r]))}
      >
        Kongsi hasil
      </button>
      <output>{nota}</output>
    </p>
  );
}
