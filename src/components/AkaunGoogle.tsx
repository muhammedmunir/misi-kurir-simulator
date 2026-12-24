import { tahapDaripadaXP } from "@/bersama/pemain-kekal";
import { type HasilMasuk, idKlienGoogle, lukisButangGoogle, masukGoogle } from "@/lib/akaun-google";
import { terpautGoogle } from "@/lib/online-identity";
import { formatRinggit } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

type Tanya = Extract<HasilMasuk, { jenis: "tanya" }>;
const huraian = ({ money, xp, vehicles }: Tanya["akaun"]) =>
  `${formatRinggit(money)}, tahap ${tahapDaripadaXP(xp)}, ${vehicles} kenderaan`;

/** Pilihan di luar bilik: kemajuan online dipautkan dengan akaun Google. Tetamu tetap boleh bermain tanpanya. */
export function AkaunGoogle({ onMasuk }: { onMasuk: (look?: string) => void }) {
  const [terpaut, setTerpaut] = useState(terpautGoogle);
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState<Tanya>();
  const [mesej, setMesej] = useState<{ ralat?: boolean; teks: string }>();
  const tempat = useRef<HTMLDivElement>(null);

  async function hantar(token: string, ganti = false) {
    setSibuk(true);
    setTanya(undefined);
    setMesej(undefined);
    const hasil = await masukGoogle(token, ganti);
    setSibuk(false);
    if (hasil.jenis === "ralat") return setMesej({ ralat: true, teks: hasil.teks });
    if (hasil.jenis === "tanya") return setTanya(hasil);
    setTerpaut(true);
    setBuka(false);
    if (hasil.jenis === "masuk") onMasuk(hasil.look);
    setMesej({
      teks:
        hasil.jenis === "masuk"
          ? "Kemajuan akaun Google anda sudah dibuka pada peranti ini."
          : "Kemajuan anda kini dipautkan dengan akaun Google. Log masuk dengan akaun yang sama di peranti lain.",
    });
  }
  const hantarTerkini = useRef(hantar);
  hantarTerkini.current = hantar;

  useEffect(() => {
    if (!buka || !tempat.current) return;
    let hidup = true;
    lukisButangGoogle(tempat.current, (token) => hidup && void hantarTerkini.current(token)).catch(
      () =>
        hidup &&
        setMesej({ ralat: true, teks: "Google tidak dapat dimuat. Semak sambungan internet atau penyekat iklan." }),
    );
    return () => {
      hidup = false;
    };
  }, [buka]);

  if (!idKlienGoogle()) return null;
  return (
    <section className="online-lobby__google" aria-labelledby="google-tajuk">
      <h2 id="google-tajuk">Simpan kemajuan dengan Google</h2>
      <p>
        {terpaut
          ? "Peranti ini dipautkan dengan akaun Google. Wang, tahap dan kenderaan anda boleh dibuka di peranti lain."
          : "Pilihan sahaja. Wang, tahap dan kenderaan anda boleh dibuka di telefon atau komputer lain. Kami tidak menyimpan e-mel atau nama sebenar anda."}
      </p>
      {!buka && (
        <button type="button" onClick={() => setBuka(true)}>
          {terpaut ? "Log masuk Google semula" : "Sambung akaun Google"}
        </button>
      )}
      {buka && <div ref={tempat} className="online-lobby__google-butang" hidden={sibuk || !!tanya} />}
      {sibuk && <output>Mengesahkan akaun Google…</output>}
      {tanya && (
        <div role="alertdialog" aria-labelledby="google-tanya" aria-describedby="google-tanya-isi">
          <h3 id="google-tanya">Guna kemajuan akaun Google?</h3>
          <p id="google-tanya-isi">
            Akaun Google: {huraian(tanya.akaun)}. Peranti ini: {huraian(tanya.peranti)}. Akaun online peranti ini akan
            dipadam dan tidak boleh dipulihkan. Permainan solo anda digabungkan ke dalam akaun Google.
          </p>
          <button type="button" onClick={() => setTanya(undefined)}>
            Kekalkan kemajuan peranti ini
          </button>
          <button type="button" onClick={() => void hantar(tanya.token, true)}>
            Guna kemajuan akaun Google
          </button>
        </div>
      )}
      {mesej && (mesej.ralat ? <p role="alert">{mesej.teks}</p> : <output>{mesej.teks}</output>)}
    </section>
  );
}
