import { tahapDaripadaXP } from "@/bersama/pemain-kekal";
import { ingatWatak } from "@/data/watak-online";
import { type HasilMasuk, idKlienGoogle, lukisButangGoogle, masukGoogle } from "@/lib/akaun-google";
import { useAwan } from "@/lib/awan";
import { type HasilSemak, bukaPermainanAkaun, semakAwan, simpanPermainanPeranti } from "@/lib/awan-urus";
import { baruBermula } from "@/lib/ingat-simpan";
import { terpautGoogle } from "@/lib/online-identity";
import { selaraskan } from "@/lib/selaras";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useRef, useState } from "react";
import { IkonGoogle } from "./Ikon";
import { PilihPermainan, PilihPermainanAwan } from "./PilihPermainan";
import "./akaun.css";

type Tanya = Extract<HasilMasuk, { jenis: "tanya" }>;
type Pilihan = "akaun" | "peranti";
const huraian = ({ money, xp, vehicles }: Tanya["akaun"]) =>
  `${formatRinggit(money)}, tahap ${tahapDaripadaXP(xp)}, ${vehicles} kenderaan`;

const DIBUKA = "Permainan daripada akaun Google anda sudah dibuka pada peranti ini.";
const DISIMPAN =
  "Seluruh permainan anda kini dipautkan dengan akaun Google. Log masuk di peranti lain untuk menyambungnya.";

/** Log masuk Google. Tetamu tetap boleh bermain tanpanya. `skrin`: dipakai oleh skrin Akaun Google, yang sendirinya ialah pilihan untuk log masuk. */
export function AkaunGoogle({
  onMasuk,
  onTerpaut,
  skrin = false,
}: { onMasuk?: (look?: string) => void; onTerpaut?: () => void; skrin?: boolean }) {
  const [terpaut, setTerpaut] = useState(terpautGoogle);
  const [buka, setBuka] = useState(() => skrin && (!terpautGoogle() || useAwan.getState().sebab === "keluar"));
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState<Tanya>();
  const [pilih, setPilih] = useState(false);
  const [mesej, setMesej] = useState<{ ralat?: boolean; teks: string }>();
  const tempat = useRef<HTMLDivElement>(null);
  const ada = useGameStateStore((s) => s.player !== null);

  async function selesai(semak: HasilSemak, baharu: boolean, pilihan?: Pilihan) {
    if (semak === "pilih" && pilihan === "akaun")
      return (await bukaPermainanAkaun()) ? DIBUKA : "Akaun disambung, tetapi permainannya belum dapat dibuka.";
    if (semak === "pilih" && !pilihan) {
      setPilih(true);
      return undefined;
    }
    if (semak === "dibuka") return DIBUKA;
    const dihantar = semak === "pilih" ? await simpanPermainanPeranti() : await selaraskan();
    if (dihantar) return DISIMPAN;
    if (useGameStateStore.getState().player)
      return "Akaun disambung. Permainan anda belum sampai ke pelayan dan akan dihantar semula semasa anda bermain.";
    return baharu
      ? "Peranti ini kini dipautkan dengan akaun Google. Permainan anda disimpan sebaik anda mula bermain."
      : "Kemajuan akaun Google anda sudah dibuka pada peranti ini.";
  }

  async function hantar(token: string, pilihan?: Pilihan) {
    setSibuk(true);
    setMesej(undefined);
    // Akaun lama peranti ini akan dipadam, jadi pendapatan online terakhirnya diserap dahulu.
    if (pilihan) await selaraskan();
    const hasil = await masukGoogle(token, !!pilihan);
    // Permainan yang baru bermula mengalah tanpa soalan; salinannya disimpan 30 hari.
    const { player, vehicles } = useGameStateStore.getState();
    const mula = player && baruBermula(player) && vehicles.filter((v) => v.owned).length < 2;
    if (hasil.jenis === "tanya" && hasil.permainan && !pilihan && mula) return void hantar(hasil.token, "akaun");
    if (hasil.jenis === "ralat" || hasil.jenis === "tanya") {
      setSibuk(false);
      setTanya(hasil.jenis === "tanya" ? hasil : undefined);
      if (hasil.jenis === "ralat") setMesej({ ralat: true, teks: hasil.teks });
      return;
    }
    setTanya(undefined);
    setTerpaut(true);
    onTerpaut?.();
    setBuka(false);
    if (hasil.jenis === "masuk") {
      ingatWatak(hasil.look);
      onMasuk?.(hasil.look);
    }
    const teks = await selesai(await semakAwan(), hasil.jenis === "dipaut", pilihan);
    setSibuk(false);
    if (teks) setMesej({ teks });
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
  const peranti = tanya && ada ? permainanKini() : undefined;
  return (
    <section className="akaun" aria-labelledby="google-tajuk">
      <h2 id="google-tajuk" className={skrin ? "hanya-pembaca" : undefined}>
        Simpan permainan dengan Google
      </h2>
      {!(skrin && mesej && !mesej.ralat) && (
        <p>
          {terpaut
            ? "Peranti ini dipautkan dengan akaun Google. Log masuk di telefon atau komputer lain untuk menyambung permainan yang sama."
            : "Hari, misi, wang, kenderaan, topi dan kurier upahan anda disimpan, dan boleh disambung di telefon atau komputer lain."}
        </p>
      )}
      {!terpaut && <p>Pilihan sahaja. Kami tidak menyimpan e-mel atau nama sebenar anda.</p>}
      {!buka && !sibuk && !skrin && (
        <button type="button" className="akaun__google" onClick={() => setBuka(true)}>
          <IkonGoogle saiz={20} />
          {terpaut ? "Log masuk Google semula" : "Sambung akaun Google"}
        </button>
      )}
      {buka && <div ref={tempat} className="akaun__butang" hidden={sibuk || !!tanya} />}
      {sibuk && <output>Membuka akaun Google…</output>}
      {tanya?.permainan && peranti && (
        <PilihPermainan
          akaun={tanya.permainan}
          peranti={peranti}
          serumpun={false}
          sibuk={sibuk}
          onNanti={() => setTanya(undefined)}
          onPilih={(pilihan) => void hantar(tanya.token, pilihan)}
        />
      )}
      {tanya && !(tanya.permainan && peranti) && !sibuk && (
        <div className="akaun__status" role="alertdialog" aria-labelledby="google-tanya" aria-describedby="google-isi">
          <h3 id="google-tanya">Guna kemajuan akaun Google?</h3>
          <p id="google-isi">
            Akaun Google: {huraian(tanya.akaun)}. Peranti ini: {huraian(tanya.peranti)}. Akaun online peranti ini akan
            dipadam dan tidak boleh dipulihkan.
            {ada && " Permainan solo anda digabungkan ke dalam akaun Google."}
          </p>
          <button type="button" className="wh-btn wh-btn--wide" onClick={() => setTanya(undefined)}>
            Kekalkan kemajuan peranti ini
          </button>
          <button
            type="button"
            className="wh-btn wh-btn--wide"
            onClick={() => void hantar(tanya.token, tanya.permainan ? "akaun" : "peranti")}
          >
            Guna kemajuan akaun Google
          </button>
        </div>
      )}
      {pilih && (
        <PilihPermainanAwan
          onNanti={() => setPilih(false)}
          onSiap={(dibuka) => {
            setPilih(false);
            setMesej({ teks: dibuka ? DIBUKA : DISIMPAN });
          }}
        />
      )}
      {mesej && (mesej.ralat ? <p role="alert">{mesej.teks}</p> : <output>{mesej.teks}</output>)}
    </section>
  );
}

function permainanKini() {
  const { player, career, jamAkhir } = useGameStateStore.getState();
  return player
    ? { nama: player.name, hari: career.day, tahap: player.level, wang: player.money, pada: jamAkhir ?? 0 }
    : undefined;
}
