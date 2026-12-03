import { isMissionComplete, missionLabels } from "@/career/missions";
import { reputationStars } from "@/career/reputation";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect } from "react";

export function ProfilePanel({ onClose }: { onClose: () => void }) {
  const player = useGameStateStore((s) => s.player);
  const career = useGameStateStore((s) => s.career);

  // Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!player) return null;

  const totalDeliveries = player.totalDeliveries;
  const successRate = totalDeliveries > 0 ? Math.round((player.successfulDeliveries / totalDeliveries) * 100) : null;
  const stars = reputationStars(player.reputation);

  return (
    <section className="wh-panel" aria-label="Profil Kurier" style={{ pointerEvents: "auto" }}>
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title">Profil Kurier</h2>
          <p className="wh-panel__usage">
            {player.name} · Lv.{player.level}
          </p>
        </div>
        <button type="button" className="wh-btn wh-btn--ghost" onClick={onClose}>
          Tutup
        </button>
      </header>

      <div className="wh-profile">
        <section className="wh-profile__section">
          <h3>Misi harian · Hari {career.day + 1}</h3>
          <ul className="mission-list">
            {career.missions.map((mission) => (
              <li key={mission.kind}>
                <strong>{missionLabels[mission.kind]}</strong>
                <span>
                  {isMissionComplete(mission) ? "Siap · " : ""}
                  {mission.progress}/{mission.target}
                </span>
                <small>
                  {formatRinggit(mission.rewardMoney)} · {mission.rewardXp} XP
                </small>
              </li>
            ))}
          </ul>
        </section>
        <div className="wh-profile__section">
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#8888a0",
              marginBottom: "6px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Kemajuan
          </h3>
          <dl className="wh-profile__grid">
            <div className="wh-profile__row">
              <dt>Level</dt>
              <dd style={{ fontWeight: 700, color: "#f59e0b", fontSize: "16px" }}>Lv.{player.level}</dd>
            </div>
            <div className="wh-profile__row">
              <dt>XP</dt>
              <dd style={{ fontVariantNumeric: "tabular-nums" }}>
                {player.xp} / {player.xpToNext}
              </dd>
            </div>
            <div className="wh-profile__row">
              <dt>XP ke seterusnya</dt>
              <dd style={{ fontVariantNumeric: "tabular-nums" }}>{player.xpToNext - player.xp}</dd>
            </div>
          </dl>

          {/* XP bar */}
          <div style={{ marginTop: "6px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "11px",
                color: "#8888a0",
                marginBottom: "3px",
              }}
            >
              <span>0</span>
              <span>{player.xpToNext}</span>
            </div>
            <div
              style={{ height: "6px", background: "rgba(255,255,255,0.1)", borderRadius: "3px", overflow: "hidden" }}
            >
              <div
                style={{
                  width: `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`,
                  height: "100%",
                  background: "#f59e0b",
                  borderRadius: "3px",
                  transition: "width 0.3s ease-out",
                }}
              />
            </div>
          </div>
        </div>

        <div
          className="wh-profile__section"
          style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)" }}
        >
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#8888a0",
              marginBottom: "6px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Reputasi
          </h3>
          <dl className="wh-profile__grid">
            <div className="wh-profile__row">
              <dt>Nilai</dt>
              <dd style={{ fontWeight: 700, fontSize: "16px", color: "#e8e8f0" }}>{player.reputation} / 100</dd>
            </div>
            <div className="wh-profile__row">
              <dt>Bintang</dt>
              <dd style={{ display: "flex", gap: "2px", fontSize: "16px", lineHeight: 1 }}>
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
              </dd>
            </div>
          </dl>
        </div>

        <div
          className="wh-profile__section"
          style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)" }}
        >
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#8888a0",
              marginBottom: "6px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Statistik Penghantaran
          </h3>
          <dl className="wh-profile__grid">
            <div className="wh-profile__row">
              <dt>Jumlah penghantaran</dt>
              <dd style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{totalDeliveries}</dd>
            </div>
            <div className="wh-profile__row">
              <dt>Berjaya</dt>
              <dd style={{ color: "#22c55e", fontVariantNumeric: "tabular-nums" }}>{player.successfulDeliveries}</dd>
            </div>
            <div className="wh-profile__row">
              <dt>Gagal</dt>
              <dd style={{ color: "#ef4444", fontVariantNumeric: "tabular-nums" }}>{player.failedDeliveries}</dd>
            </div>
            <div className="wh-profile__row">
              <dt>Kadar kejayaan</dt>
              <dd style={{ fontWeight: 700, fontSize: "16px", color: successRate !== null ? "#f59e0b" : "#8888a0" }}>
                {successRate !== null ? `${successRate}%` : "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div
          className="wh-profile__section"
          style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)" }}
        >
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#8888a0",
              marginBottom: "6px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Pendapatan
          </h3>
          <dl className="wh-profile__grid">
            <div className="wh-profile__row">
              <dt>Jumlah pendapatan</dt>
              <dd style={{ fontWeight: 700, fontSize: "18px", color: "#f59e0b" }}>
                {formatRinggit(player.totalEarnings)}
              </dd>
            </div>
            <div className="wh-profile__row">
              <dt>Wang semasa</dt>
              <dd style={{ fontWeight: 600, color: "#22c55e" }}>{formatRinggit(player.money)}</dd>
            </div>
          </dl>
        </div>

        <div
          className="wh-profile__section"
          style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)" }}
        >
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#8888a0",
              marginBottom: "6px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Permainan
          </h3>
          <dl className="wh-profile__grid">
            <div className="wh-profile__row">
              <dt>Dicipta pada</dt>
              <dd style={{ fontSize: "12px", color: "#a9aec0" }}>
                {new Date(player.createdAt).toLocaleDateString("ms-MY", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </dd>
            </div>
            <div className="wh-profile__row">
              <dt>Kemas kini terakhir</dt>
              <dd style={{ fontSize: "12px", color: "#a9aec0" }}>
                {new Date(player.updatedAt).toLocaleDateString("ms-MY", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
