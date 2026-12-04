import { isMissionComplete } from "@/career/missions";
import { reputationStars } from "@/career/reputation";
import { formatDuration, formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";

export function ManifestSummaryPanel() {
  const summary = useDeliveryStore((s) => s.session.summary);
  const acknowledgeSummary = useDeliveryStore((s) => s.acknowledgeSummary);
  const player = useGameStateStore((s) => s.player);
  const missions = useGameStateStore((s) => s.career.missions);

  if (!summary) return null;

  const { delivered, returned, earned, xp, durationMs } = summary;
  const stars = player ? reputationStars(player.reputation) : 0;

  return (
    <dialog open className="wh-panel wh-summary" style={{ pointerEvents: "auto" }}>
      <div className="wh-panel__title">Ringkasan Manifest</div>
      <dl className="wh-summary__grid">
        <div className="wh-summary__row">
          <dt>Dihantar</dt>
          <dd>{delivered}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>Dipulangkan</dt>
          <dd>{returned}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>Ditolak pelanggan</dt>
          <dd>{summary.refused ?? 0}</dd>
        </div>
        <div className="wh-summary__row">
          <dt>Pendapatan</dt>
          <dd className="wh-summary__value--earned">{formatRinggit(earned)}</dd>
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
        <div className="wh-summary__row">
          <dt>Misi harian siap</dt>
          <dd>
            {missions.filter(isMissionComplete).length} / {missions.length}
          </dd>
        </div>
        {player && (
          <div className="wh-summary__row">
            <dt>Reputasi</dt>
            <dd style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ display: "flex", gap: "1px", fontSize: "13px", lineHeight: 1 }}>
                {["star-0", "star-1", "star-2", "star-3", "star-4"].map((key, i) => (
                  <span
                    key={key}
                    style={{
                      color: i < stars ? "#f59e0b" : "rgba(255,255,255,0.25)",
                    }}
                  >
                    ★
                  </span>
                ))}
              </span>
              <span style={{ color: "#e8e8f0", fontSize: "13px" }}>{player.reputation}/100</span>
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
