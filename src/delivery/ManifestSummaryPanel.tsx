import { isMissionComplete } from "@/career/missions";
import { reputationStars } from "@/career/reputation";
import { Ikon } from "@/components/Ikon";
import { Cop } from "@/components/KodBar";
import { useOnlineWorld } from "@/lib/online-world";
import { formatDuration, formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";

export function ManifestSummaryPanel() {
  const summary = useDeliveryStore((s) => s.session.summary);
  const acknowledgeSummary = useDeliveryStore((s) => s.acknowledgeSummary);
  const player = useGameStateStore((s) => s.player);
  const missions = useGameStateStore((s) => s.career.missions);
  // Misi dan reputasi hanya wujud dalam permainan solo.
  const online = useOnlineWorld((s) => s.active);

  if (!summary) return null;

  const { delivered, returned, earned, xp, durationMs } = summary;
  const stars = player ? reputationStars(player.reputation) : 0;

  return (
    <dialog open className="wh-panel wh-summary" style={{ pointerEvents: "auto" }}>
      <h2 className="wh-panel__title">Ringkasan Manifest</h2>
      <p className="wh-summary__upah">
        <span>Pendapatan</span>
        <strong>{formatRinggit(earned)}</strong>
        <Cop>Diterima</Cop>
      </p>
      <dl className="wh-summary__grid">
        <div className="wh-summary__row">
          <dt>Dihantar</dt>
          <dd>{delivered}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>Dipulangkan</dt>
          <dd>{returned}</dd>
        </div>
        {!!summary.disimpan && (
          <div className="wh-summary__row">
            <dt>Disimpan untuk esok</dt>
            <dd>{summary.disimpan}</dd>
          </div>
        )}
        <div className="wh-summary__row">
          <dt>Ditolak pelanggan</dt>
          <dd>{summary.refused ?? 0}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>COD disetor</dt>
          <dd>{formatRinggit(summary.codCollected ?? 0)}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>XP</dt>
          <dd>+{xp} XP</dd>
        </div>
        <div className="wh-summary__row">
          <dt>Masa</dt>
          <dd>{formatDuration(durationMs)}</dd>
        </div>
        {!online && (
          <div className="wh-summary__row">
            <dt>Misi harian siap</dt>
            <dd>
              {missions.filter(isMissionComplete).length} / {missions.length}
            </dd>
          </div>
        )}
        {!online && player && (
          <div className="wh-summary__row">
            <dt>Reputasi</dt>
            <dd>
              <span className="bintang" aria-hidden="true">
                {["star-0", "star-1", "star-2", "star-3", "star-4"].map((key, i) => (
                  <span key={key} data-isi={i < stars || undefined}>
                    <Ikon nama="bintang" saiz={13} />
                  </span>
                ))}
              </span>{" "}
              {player.reputation}/100
            </dd>
          </div>
        )}
      </dl>
      <button type="button" className="wh-btn wh-btn--primary wh-summary__btn" onClick={() => acknowledgeSummary()}>
        Manifest baharu
      </button>
    </dialog>
  );
}
