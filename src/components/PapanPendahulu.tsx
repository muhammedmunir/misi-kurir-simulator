import { type Kedudukan, type Mod, type Papan, type Skor, bacaPapan } from "@/bersama/papan";
import { onlineEndpoint } from "@/lib/online-client";
import { adaIdentiti, onlineIdentity } from "@/lib/online-identity";
import { KUNCI_NAMA, namaSamaran, selaraskan } from "@/lib/selaras";
import { formatRinggit } from "@/lib/utils";
import { cleanName, errorText } from "@/online/protocol";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useCallback, useEffect, useId, useState } from "react";
import { Helaian } from "./Helaian";
import { Pautan } from "./Pautan";
import "./papan-pendahulu.css";

async function ambilPapan(mod: Mod, signal: AbortSignal): Promise<Papan | null> {
  const badan = { mod, ...(adaIdentiti() ? { id: onlineIdentity().playerId } : {}) };
  const jawapan = await fetch(onlineEndpoint("/papan"), { method: "POST", body: JSON.stringify(badan), signal });
  return jawapan.ok ? bacaPapan(await jawapan.json()) : null;
}

const Baris = ({ tempat, skor, saya }: { tempat: number; skor: Skor; saya?: boolean }) => (
  <>
    <span className="pendahulu__tempat">{tempat}</span>
    <span className="pendahulu__nama">
      {skor.nama}
      {saya && " (anda)"}
      <small>{skor.serahan} penghantaran</small>
    </span>
    <span className="pendahulu__wang">{formatRinggit(skor.wang)}</span>
  </>
);

/** Skor yang seri berkongsi tempat, sama seperti kiraan pelayan bagi pemain sendiri. */
const tempatDi = (senarai: Skor[], i: number) => senarai.findIndex((s) => s.wang === senarai[i].wang) + 1;
const sayaDi = (senarai: Skor[], saya: Kedudukan | null) =>
  saya ? senarai.findIndex((s) => s.nama === saya.nama && s.wang === saya.wang && s.serahan === saya.serahan) : -1;

const bakiMinggu = (tamat: number) => {
  const jam = Math.max(1, Math.ceil((tamat - Date.now()) / 3_600_000));
  return jam >= 48 ? `${Math.ceil(jam / 24)} hari lagi` : `${jam} jam lagi`;
};

const TEMPOH = [
  ["minggu", "Minggu ini"],
  ["semua", "Sepanjang masa"],
] as const;
const MOD = [
  ["semua", "Semua"],
  ["solo", "Solo"],
  ["bersama", "Bersama"],
] as const;

function Pilihan<T extends string>({
  legenda,
  senarai,
  nilai,
  onPilih,
}: { legenda: string; senarai: readonly (readonly [T, string])[]; nilai: T; onPilih: (v: T) => void }) {
  return (
    <fieldset className="pendahulu__pilihan">
      <legend className="pendahulu__legenda">{legenda}</legend>
      {senarai.map(([v, label]) => (
        <button key={v} type="button" className="wh-btn" aria-pressed={nilai === v} onClick={() => onPilih(v)}>
          {label}
        </button>
      ))}
    </fieldset>
  );
}

/** Pemain solo tidak menghantar apa-apa kepada pelayan sehingga mereka memilih untuk menyertai papan di sini. */
function SertaiPapan({ onSertai }: { onSertai: () => void }) {
  const [nama, setNama] = useState(namaSamaran);
  const [ralat, setRalat] = useState<string>();
  const [sibuk, setSibuk] = useState(false);
  const id = useId();
  return (
    <form
      className="pendahulu__sertai"
      onSubmit={async (event) => {
        event.preventDefault();
        const bersih = cleanName(nama);
        if (!bersih) return setRalat(errorText("nama"));
        try {
          localStorage.setItem(KUNCI_NAMA, bersih);
        } catch {
          return setRalat("Pelayar ini menyekat storan, jadi nama anda tidak dapat disimpan.");
        }
        setSibuk(true);
        onlineIdentity();
        await selaraskan();
        onSertai();
      }}
    >
      <h2>Sertai papan pendahulu</h2>
      <p>Penghantaran solo anda dikira mulai sekarang. Wang, kenderaan dan tahap solo dikongsi dengan main bersama.</p>
      <label htmlFor={id}>Nama samaran</label>
      <input
        id={id}
        value={nama}
        autoComplete="nickname"
        disabled={sibuk}
        aria-invalid={ralat ? true : undefined}
        aria-describedby={ralat ? `${id}-ralat` : undefined}
        onChange={(event) => {
          setNama(event.target.value);
          setRalat(undefined);
        }}
      />
      {ralat && (
        <p id={`${id}-ralat`} role="alert">
          {ralat}
        </p>
      )}
      <p className="nota">
        Semua orang boleh melihat nama ini. Baca <Pautan ke="privasi">Dasar Privasi</Pautan>.
      </p>
      <button type="submit" className="wh-btn wh-btn--primary wh-btn--wide" disabled={sibuk}>
        {sibuk ? "Menyertai…" : "Sertai papan"}
      </button>
    </form>
  );
}

export function PapanPendahulu() {
  const navigate = useSceneStore((s) => s.navigate);
  const [tempoh, setTempoh] = useState<"minggu" | "semua">("minggu");
  const [mod, setMod] = useState<Mod>("semua");
  const [ahli, setAhli] = useState(() => adaIdentiti() && namaSamaran() !== "");
  const [papan, setPapan] = useState<Papan | "memuat" | "ralat">("memuat");
  const muat = useCallback(() => {
    const batal = new AbortController();
    setPapan("memuat");
    ambilPapan(mod, AbortSignal.any?.([batal.signal, AbortSignal.timeout(12_000)]) ?? batal.signal).then(
      (p) => !batal.signal.aborted && setPapan(p ?? "ralat"),
      () => !batal.signal.aborted && setPapan("ralat"),
    );
    return () => batal.abort();
  }, [mod]);
  useEffect(() => muat(), [muat]);

  const data = typeof papan === "object" ? papan : null;
  const senarai = data?.[tempoh] ?? [];
  const saya = data?.saya[tempoh] ?? null;
  const barisSaya = sayaDi(senarai, saya);
  return (
    <Helaian tajuk="Papan pendahulu" kelas="pendahulu" onKembali={() => navigate(Scene.MENU)}>
      <p className="nota">Wang daripada penghantaran, tidak termasuk ganjaran misi.</p>
      <Pilihan legenda="Cara bermain" senarai={MOD} nilai={mod} onPilih={setMod} />
      <Pilihan legenda="Tempoh" senarai={TEMPOH} nilai={tempoh} onPilih={setTempoh} />
      {papan === "memuat" && <output>Mengambil kedudukan pemain…</output>}
      {papan === "ralat" && (
        <div role="alert">
          <p>Papan pendahulu tidak dapat diambil. Semak sambungan internet anda.</p>
          <button type="button" className="wh-btn" onClick={muat}>
            Cuba lagi
          </button>
        </div>
      )}
      {data && senarai.length === 0 && (
        <p>
          {tempoh === "minggu"
            ? "Belum ada penghantaran minggu ini. Tempat pertama masih kosong."
            : "Belum ada penghantaran. Tempat pertama masih kosong."}
        </p>
      )}
      {data && senarai.length > 0 && (
        <ol className="pendahulu__senarai">
          {senarai.map((s, i) => (
            // Nama samaran boleh berulang, jadi tempat dalam senarai ialah kuncinya.
            // biome-ignore lint/suspicious/noArrayIndexKey: senarai diganti sepenuhnya setiap kali dimuat
            <li key={i} data-saya={i === barisSaya || undefined}>
              <Baris tempat={tempatDi(senarai, i)} skor={s} saya={i === barisSaya} />
            </li>
          ))}
        </ol>
      )}
      {saya && barisSaya < 0 && (
        <p className="pendahulu__saya">
          <Baris tempat={saya.tempat} skor={saya} saya />
        </p>
      )}
      {data && tempoh === "minggu" && <p className="nota">Papan mingguan bermula semula {bakiMinggu(data.tamat)}.</p>}
      {!ahli && (
        <SertaiPapan
          onSertai={() => {
            setAhli(true);
            muat();
          }}
        />
      )}
      <button
        type="button"
        className={`wh-btn wh-btn--wide${ahli ? " wh-btn--primary" : ""}`}
        onClick={() => navigate(Scene.ONLINE)}
      >
        Main bersama
      </button>
    </Helaian>
  );
}
