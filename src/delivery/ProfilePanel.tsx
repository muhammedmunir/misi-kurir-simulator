import { namaKenangan } from "@/acara/acara";
import { bukaPendek } from "@/cabaran/PanelPendek";
import { formatMasa, rekodHariIni, sedangLumba, useLumba } from "@/cabaran/lumba";
import { useSasaran } from "@/career/GarisSasaran";
import { CIRI, TANGGA, gelaran, kunciCiri } from "@/career/ciri";
import { copKad } from "@/career/hadir";
import { type Langganan, TAHAP_LANGGANAN, tahapBerikut, tahapLangganan } from "@/career/langganan";
import { type Mission, badges, isMissionComplete, missionLabels } from "@/career/missions";
import { grades, nextStep, rank } from "@/career/ranks";
import { reputationStars } from "@/career/reputation";
import { LEVEL_MAKS, hadiahLevel } from "@/career/tahap";
import { Ikon } from "@/components/Ikon";
import { reputationBonusPercent } from "@/delivery/express";
import { fullMode } from "@/dev/full-mode";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useGameStateStore } from "@/store/gamestate";
import { KadHadir } from "@/tutorial/KadHadir";
import type { Player } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";
import { NAMA_MUSIM, jadualMusim, musimPada, tarikhMusim } from "@/world/musim";
import { namaPenerima } from "@/world/premises";
import { useMemo, useState } from "react";

export function ProfilePanel({ onClose }: { onClose: () => void }) {
  const player = useGameStateStore((s) => s.player);
  const career = useGameStateStore((s) => s.career);

  useEsc(onClose);

  if (!player) return null;

  const totalDeliveries = player.totalDeliveries;
  const successRate = totalDeliveries > 0 ? Math.round((player.successfulDeliveries / totalDeliveries) * 100) : null;
  const stars = reputationStars(player.reputation);

  const rekod = rekodHariIni();
  const grade = grades[rank(player)];
  const paths = Object.entries(career.distance ?? {});
  const metres = paths.reduce((sum, [, distance]) => sum + distance, 0);
  const favourite = paths.filter(([key]) => key !== "foot").sort((a, b) => b[1] - a[1])[0];
  const stats = [
    ["Jumlah penghantaran", totalDeliveries],
    ["Berjaya", player.successfulDeliveries],
    ["Gagal", player.failedDeliveries],
    ["Kadar kejayaan", successRate === null ? "Belum ada" : `${successRate}%`],
    [
      "Ekspres tepat masa",
      career.expressTotal ? `${Math.round((100 * (career.expressTimely ?? 0)) / career.expressTotal)}%` : "Belum ada",
    ],
    ["Jarak perjalanan", `${(metres / 1000).toFixed(2)} km`],
    ["Kenderaan kegemaran", favourite ? modelOf(favourite[0])?.name : "Belum ada"],
    ["Jumlah pendapatan", formatRinggit(player.totalEarnings)],
    ["Wang semasa", formatRinggit(player.money)],
  ] as const;
  return (
    <section className="wh-panel career" data-panel="profil" aria-label="Profil Kurier">
      <header className="wh-panel__head">
        <div>
          <p className="wh-panel__usage">Profil Kurier · {player.name}</p>
          <h2>Kerjaya</h2>
        </div>
        <div className="career-butang">
          <ButangSimpan />
          <button type="button" className="wh-btn wh-btn--ghost" onClick={onClose}>
            Tutup
          </button>
        </div>
      </header>
      <div className="career-body">
        <div>
          <h3>{grade.name}</h3>
          {gelaran(player.level) && <p className="career-gelaran">{gelaran(player.level)}</p>}
          <p>
            Lv.{player.level} · {fullMode ? "semua dibuka" : `${player.xp} / ${player.xpToNext} XP`}
          </p>
          <progress aria-label="Kemajuan tahap" value={player.xp} max={player.xpToNext} />
          <p>
            Reputasi {player.reputation} / 100{" "}
            <span className="bintang" aria-hidden="true">
              {["star-0", "star-1", "star-2", "star-3", "star-4"].map((key, i) => (
                <span key={key} data-isi={i < stars || undefined}>
                  ★
                </span>
              ))}
            </span>
          </p>
          <p>{stars ? `Bayaran serahan +${reputationBonusPercent(player.reputation)}%` : "Belum ada bonus bayaran"}</p>
          <details className="career-reputasi">
            <summary>Cara reputasi dikira</summary>
            <ul>
              <li>Serah terus: +2. Tinggal pada jiran: +1.</li>
              <li>Parkir dalam kotak di alamat: +1. Di luar kotak: −2.</li>
              <li>Ekspres lewat: −1.</li>
              <li>Setiap 20 mata ialah satu bintang, dan setiap bintang menambah bayaran 5%.</li>
              <li>Parsel ekspres bermula pada 20 mata. Kenaikan pangkat juga memerlukan reputasi.</li>
            </ul>
          </details>
          <p className="career-next">{nextStep(player)}</p>
          <h3>Tangga kerjaya</h3>
          <Tangga player={player} />
          <h3>Pelanggan tetap</h3>
          <Pelanggan langganan={career.langganan ?? {}} />
          <h3>Rekod perjalanan</h3>
          <dl className="wh-profile__grid">
            {stats.map(([k, v]) => (
              <div key={k} className="wh-profile__row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3>Misi harian · Hari {career.day + 1}</h3>
          <Goals missions={career.missions} />
          {career.challenge && (
            <>
              <h3>Cabaran harian</h3>
              <Goals missions={[career.challenge]} />
            </>
          )}
          <h3>Cabaran pendek</h3>
          <p>Tiga cabaran satu hingga dua minit, dengan motor pinjaman.</p>
          <button
            type="button"
            className="wh-btn"
            onClick={() => {
              onClose();
              bukaPendek();
            }}
          >
            Pilih cabaran
          </button>
          <h3>Lumba Risalah</h3>
          <p>
            {kunciCiri(player, "lumba")
              ? `Dibuka pada Lv.${CIRI.lumba.level}.`
              : rekod === null
                ? "Belum dicuba hari ini."
                : `Masa terbaik anda hari ini: ${formatMasa(rekod)}`}
          </p>
          {!sedangLumba() && !kunciCiri(player, "lumba") && (
            <button
              type="button"
              className="wh-btn"
              onClick={() => {
                onClose();
                useLumba.setState({ buka: true });
              }}
            >
              Lihat lumba hari ini
            </button>
          )}
          <h3>Misi mingguan · Minggu {Math.floor(career.day / 7) + 1}</h3>
          <Goals missions={career.weekly ?? []} />
          <h3>Kad kehadiran</h3>
          <KadHadir terkumpul={copKad(career.hadir)} />
          <h3>Kalendar musim</h3>
          <KalendarMusim />
          {!!career.kenangan?.length && (
            <>
              <h3>Kenangan acara</h3>
              <ul className="career-awards">
                {career.kenangan.map((k) => (
                  <li key={k} data-earned>
                    <Ikon nama="hadiah" saiz={16} /> {namaKenangan(k)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3>
            Lencana · {career.badges?.length ?? 0}/{badges.length}
          </h3>
          <ul className="career-awards">
            {badges.map((b) => (
              <li key={b} data-earned={career.badges?.includes(b)}>
                {career.badges?.includes(b) && <Ikon nama="siap" saiz={16} />} {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
/** Permainan disimpan sendiri; butang ini untuk pemain yang mahu pasti sebelum menutup pelayar. */
function ButangSimpan() {
  const [keadaan, setKeadaan] = useState<"sedia" | "siap" | "gagal">("sedia");
  return (
    <button
      type="button"
      className="wh-btn"
      onClick={async () => setKeadaan((await saveNow(saveBackends.current, Date.now())) ? "siap" : "gagal")}
    >
      <span aria-live="polite">
        {keadaan === "siap" ? "Sudah disimpan" : keadaan === "gagal" ? "Gagal, cuba lagi" : "Simpan"}
      </span>
    </button>
  );
}
/** Tiga anak tangga seterusnya; senarai penuh dibuka apabila diminta. */
function Tangga({ player }: { player: Player }) {
  const kini = useSasaran();
  const terbuka = (t: (typeof TANGGA)[number]) => (t.ciri ? !kunciCiri(player, t.ciri) : player.level >= t.level);
  const belum = TANGGA.filter((t) => !terbuka(t));
  const baris = (t: (typeof TANGGA)[number]) => (
    <div key={t.nama} className="wh-profile__row">
      <dt>{t.nama}</dt>
      <dd>{terbuka(t) ? "Terbuka" : `Lv.${t.level}`}</dd>
    </div>
  );
  return (
    <>
      {kini && (
        <p>
          Sasaran: {kini.sasaran.penuh}
          {kini.baki.length ? ` (${kini.baki.join(", ")})` : ", sudah boleh dibeli"}
        </p>
      )}
      <dl className="wh-profile__grid">{belum.slice(0, 3).map(baris)}</dl>
      <details className="career-reputasi">
        <summary>Semua yang dibuka mengikut level</summary>
        <dl className="wh-profile__grid">{TANGGA.map(baris)}</dl>
      </details>
      <details className="career-reputasi">
        <summary>Beza level, reputasi dan pangkat</summary>
        <ul>
          <li>
            Level naik dengan XP daripada serahan dan misi, sehingga Lv.{LEVEL_MAKS}. Level membuka kenderaan dan kerja
            baharu.
          </li>
          <li>
            Setiap level memberi wang: Lv.{Math.min(LEVEL_MAKS, player.level + 1)} memberi{" "}
            {formatRinggit(hadiahLevel(Math.min(LEVEL_MAKS, player.level + 1)))}.
          </li>
          <li>Reputasi datang daripada layanan yang baik. Ia menaikkan bayaran, bukan level.</li>
          <li>Pangkat memerlukan kedua-duanya, dan menambah bayaran asas.</li>
        </ul>
      </details>
    </>
  );
}
function KalendarMusim() {
  const [jadual, kini] = useMemo(() => {
    const hari = new Date();
    return [jadualMusim(hari), musimPada(hari)];
  }, []);
  return (
    <>
      <dl className="wh-profile__grid">
        {jadual.map(({ musim, mula, tamat }) => (
          <div key={musim} className="wh-profile__row">
            <dt>{NAMA_MUSIM[musim]}</dt>
            <dd>
              {musim === kini ? "Sekarang" : tarikhMusim(mula)} hingga {tarikhMusim(tamat)}
            </dd>
          </div>
        ))}
      </dl>
      <p>Tarikh Ramadan dan Hari Raya ialah jangkaan, tertakluk kepada anak bulan.</p>
    </>
  );
}
function Pelanggan({ langganan }: { langganan: Langganan }) {
  const senarai = Object.entries(langganan).sort((a, b) => b[1] - a[1]);
  if (!senarai.length)
    return (
      <p>Hantar {TAHAP_LANGGANAN[0].kali} kali ke alamat yang sama. Penghuninya akan mengenali anda dan memberi tip.</p>
    );
  return (
    <ul className="career-goals">
      {senarai.map(([id, kali]) => {
        const kini = tahapLangganan(kali);
        const sasaran = tahapBerikut(kali)?.kali;
        return (
          <li key={id}>
            <div>
              <span className="career-goals__nama">{namaPenerima(id)}</span>
              <small>{kini ? `${kini.nama} · tip ${formatRinggit(kini.tip)}` : "Belum kenal rapat"}</small>
            </div>
            <span>{sasaran ? `${kali}/${sasaran}` : kali} kunjungan</span>
            <progress aria-label={`Kunjungan: ${namaPenerima(id)}`} value={kali} max={sasaran ?? kali} />
          </li>
        );
      })}
    </ul>
  );
}
function Goals({ missions }: { missions: Mission[] }) {
  return (
    <ul className="career-goals">
      {missions.map((m) => (
        <li key={m.kind}>
          <div>
            <span className="career-goals__nama">{missionLabels[m.kind]}</span>
            <small>
              {formatRinggit(m.rewardMoney)} · {m.rewardXp} XP
            </small>
          </div>
          <span>
            {isMissionComplete(m) ? "Siap · " : ""}
            {m.progress}/{m.target}
          </span>
          <progress
            aria-label={`Kemajuan: ${missionLabels[m.kind]}`}
            value={Math.min(m.progress, m.target)}
            max={m.target}
          />
        </li>
      ))}
    </ul>
  );
}
