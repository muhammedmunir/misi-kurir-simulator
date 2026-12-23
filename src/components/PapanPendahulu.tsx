import { type Kedudukan, type Papan, type Skor, bacaPapan } from "@/bersama/papan";
import { onlineEndpoint } from "@/lib/online-client";
import { adaIdentiti, onlineIdentity } from "@/lib/online-identity";
import { formatRinggit } from "@/lib/utils";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useCallback, useEffect, useState } from "react";
import { Helaian } from "./Helaian";
import "./papan-pendahulu.css";

async function ambilPapan(signal: AbortSignal): Promise<Papan | null> {
  const badan = adaIdentiti() ? { id: onlineIdentity().playerId } : {};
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

export function PapanPendahulu() {
  const navigate = useSceneStore((s) => s.navigate);
  const [tempoh, setTempoh] = useState<"minggu" | "semua">("minggu");
  const [papan, setPapan] = useState<Papan | "memuat" | "ralat">("memuat");
  const muat = useCallback(() => {
    const batal = new AbortController();
    setPapan("memuat");
    ambilPapan(AbortSignal.any?.([batal.signal, AbortSignal.timeout(12_000)]) ?? batal.signal).then(
      (p) => !batal.signal.aborted && setPapan(p ?? "ralat"),
      () => !batal.signal.aborted && setPapan("ralat"),
    );
    return () => batal.abort();
  }, []);
  useEffect(() => muat(), [muat]);

  const data = typeof papan === "object" ? papan : null;
  const senarai = data?.[tempoh] ?? [];
  const saya = data?.saya[tempoh] ?? null;
  const barisSaya = sayaDi(senarai, saya);
  return (
    <Helaian tajuk="Papan pendahulu" kelas="pendahulu" onKembali={() => navigate(Scene.MENU)}>
      <p className="nota">Wang yang diperoleh daripada penghantaran online, daripada semua bilik.</p>
      <fieldset className="pendahulu__tempoh">
        <legend className="pendahulu__legenda">Tempoh</legend>
        {(
          [
            ["minggu", "Minggu ini"],
            ["semua", "Sepanjang masa"],
          ] as const
        ).map(([nilai, label]) => (
          <button
            key={nilai}
            type="button"
            className="wh-btn"
            aria-pressed={tempoh === nilai}
            onClick={() => setTempoh(nilai)}
          >
            {label}
          </button>
        ))}
      </fieldset>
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
            ? "Belum ada penghantaran online minggu ini. Tempat pertama masih kosong."
            : "Belum ada penghantaran online. Tempat pertama masih kosong."}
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
      <button type="button" className="wh-btn wh-btn--primary wh-btn--wide" onClick={() => navigate(Scene.ONLINE)}>
        Main bersama
      </button>
    </Helaian>
  );
}
