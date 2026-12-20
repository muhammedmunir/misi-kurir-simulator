import { Promotion } from "@/career/Promotion";
import { reputationStars } from "@/career/reputation";
import { HandoverPanel } from "@/delivery/HandoverPanel";
import { ManifestSummaryPanel } from "@/delivery/ManifestSummaryPanel";
import { ProfilePanel } from "@/delivery/ProfilePanel";
import { isBulk } from "@/delivery/bulk";
import { inHand } from "@/delivery/carry";
import { expressDeadline } from "@/delivery/express";
import { isPallet } from "@/delivery/pallet";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { nextTargetZone, pendingCargo } from "@/lib/delivery-system";
import { useOnline } from "@/lib/online-client";
import { returnToOnlineLobby, useOnlineWorld } from "@/lib/online-world";
import { setProfileOpen } from "@/lib/profile-panel";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { lowEnergyPercent } from "@/vehicles/energy";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { speedKmh } from "@/vehicles/motor-physics";
import { useEffect, useId, useState } from "react";
import { playerState } from "./3d/PlayerController";
import { shouldShowTouchControls } from "./TouchJoystick";
import { staminaHint } from "./stamina-hint";

function ExpressTimer({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const remaining = Math.max(0, deadline - now);
  const seconds = Math.ceil(remaining / 1000);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span
      className="express-timer"
      data-warning={remaining < 60_000}
      role="timer"
      aria-label={`Baki masa ekspres: ${clock}`}
    >
      {remaining === 0 ? "Lewat · " : ""}
      {clock}
    </span>
  );
}

function SoloHUD() {
  const navigate = useSceneStore((s) => s.navigate);
  const currentScene = useSceneStore((s) => s.currentScene);
  const player = useGameStateStore((s) => s.player);
  const missionNotice = useGameStateStore((s) => s.missionNotice);
  const minutes = useGameStateStore((s) => Math.floor(s.worldMinutes));
  const clock = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const session = useDeliveryStore((s) => s.session);
  const panelOpen = useDeliveryStore((s) => s.session.panelOpen);
  const fuelOpen = useFuelStation((s) => s.station !== null);
  const chargeOpen = useCharging((s) => s.station !== null);
  const otherPanelOpen = panelOpen || fuelOpen || chargeOpen || !!session.handover;
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const energy = vehicle && modelOf(vehicle.id)?.energy;
  const kind = vehicle && modelOf(vehicle.id)?.kind;
  const fuelPercent =
    vehicle && vehicle.specs.fuelCapacity > 0
      ? Math.floor(Math.min(1, Math.max(0, vehicle.fuel / vehicle.specs.fuelCapacity)) * 100)
      : null;

  const pending = pendingCargo(session);
  const bulkPending = pending.filter(isBulk).length;
  const palletPending = pending.filter(isPallet).length;
  const loadingPallets = session.phase === "loading" && kind === "lori";
  const vehicleLabel =
    kind === "lori"
      ? "lori"
      : kind === "van"
        ? "van"
        : kind === "kereta"
          ? "kereta"
          : energy === "manusia"
            ? "basikal"
            : "motor";
  const hasPacket = pending.length > 0 || session.phase === "loading";
  const nextPacket = pending[0] ?? null;
  const targetZone = nextTargetZone(session);
  const receiver = nextPacket ? distinctReceiverName(targetZone?.name, nextPacket.receiverName) : null;
  const deadline = nextPacket ? expressDeadline(nextPacket) : null;
  const interactionMessage = session.interactionMessage;
  const completeMessage = session.completeMessage;

  const [touch] = useState(shouldShowTouchControls);
  const [isOnFoot, setIsOnFoot] = useState(() => playerState.isOnFoot());
  const [speed, setSpeed] = useState(() => speedKmh(playerState.getSpeed()));
  const [stamina, setStamina] = useState(() => Math.ceil(playerState.getStamina().value));
  const [exhausted, setExhausted] = useState(() => playerState.getStamina().exhausted);
  const [levelUpNotice, setLevelUpNotice] = useState<{ level: number; time: number } | null>(null);
  const [showProfile, setShowProfile] = useState(false);

  // Poll game state at 10 Hz so the status card tracks mounting/dismounting and
  // live speed without subscribing to the render loop.
  useEffect(() => {
    const id = window.setInterval(() => {
      setIsOnFoot(playerState.isOnFoot());
      setSpeed(speedKmh(playerState.getSpeed()));
      const nextStamina = playerState.getStamina();
      setStamina(Math.ceil(nextStamina.value));
      setExhausted(nextStamina.exhausted);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Detect level up via a reactive subscription (immediate, not interval-delayed).
  // The first time a player appears (e.g. after a save load) only records the
  // level; a level that arrives with a save must not trigger a notice.
  useEffect(() => {
    let lastLevel: number | null = null;
    const unsub = useGameStateStore.subscribe((state) => {
      const p = state.player;
      if (!p) {
        lastLevel = null;
        return;
      }
      if (lastLevel === null) {
        lastLevel = p.level;
        return;
      }
      if (p.level > lastLevel) {
        setLevelUpNotice((prev) => (prev ? prev : { level: p.level, time: Date.now() }));
      }
      lastLevel = p.level;
    });
    return unsub;
  }, []);

  // Auto-hide level up notice after ~3s
  useEffect(() => {
    if (!levelUpNotice) return;
    const t = window.setTimeout(() => setLevelUpNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [levelUpNotice]);

  useEffect(() => {
    if (!missionNotice) return;
    const id = window.setTimeout(() => useGameStateStore.setState({ missionNotice: null }), 5500);
    return () => window.clearTimeout(id);
  }, [missionNotice]);

  // Profile panel: stop player movement while open
  useEffect(() => {
    setProfileOpen(showProfile);
    return () => setProfileOpen(false);
  }, [showProfile]);

  if (!player || currentScene !== Scene.GAME) return null;

  const handleSave = async () => {
    await saveNow(saveBackends.current, Date.now());
  };

  const handleMenu = async () => {
    // Tunggu simpanan selesai sebelum keluar ke menu. Jika gagal, permainan
    // masih dalam memori: tetap keluar dan menu utama memaklumkan kegagalan.
    await saveNow(saveBackends.current, Date.now());
    navigate(Scene.MENU);
  };

  const stars = reputationStars(player.reputation);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        pointerEvents: "none",
      }}
    >
      {/* Top bar */}
      <div className="hud-top">
        <div className="hud-top__status">
          <div
            className="hud-top__level"
            style={{
              background: "rgba(12, 14, 20, 0.84)",
              backdropFilter: "blur(10px)",
              borderRadius: "8px",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontSize: "14px", lineHeight: 1, fontWeight: 600, color: "var(--color-primary)" }}>
              Lv.{player.level}
            </span>
            <div
              className="hud-top__xp"
              style={{
                height: "4px",
                background: "rgba(255,255,255,0.2)",
                borderRadius: "2px",
                overflow: "hidden",
              }}
              aria-label={`XP ${player.xp} daripada ${player.xpToNext}`}
            >
              <div
                style={{
                  width: `${(player.xp / player.xpToNext) * 100}%`,
                  height: "100%",
                  background: "var(--color-primary)",
                  borderRadius: "2px",
                }}
              />
            </div>
            <div
              className="hud-top__reputation"
              style={{
                display: "flex",
                gap: "1px",
                fontSize: "10px",
                lineHeight: 1,
              }}
              aria-label={`Reputasi ${player.reputation} daripada 100`}
            >
              {["star-0", "star-1", "star-2", "star-3", "star-4"].map((key, i) => (
                <span
                  key={key}
                  style={{
                    color: i < stars ? "var(--color-primary)" : "rgba(255,255,255,0.25)",
                    textShadow: i < stars ? "0 0 4px var(--color-primary)" : "none",
                  }}
                >
                  ★
                </span>
              ))}
            </div>
          </div>
          <div
            className="hud-top__balance"
            style={{
              background: "rgba(12, 14, 20, 0.84)",
              border: "1px solid rgba(34, 197, 94, 0.3)",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--color-text)",
              display: "flex",
              alignItems: "center",
              whiteSpace: "nowrap",
            }}
          >
            <span>{formatRinggit(player.money)}</span>
            <time
              dateTime={clock}
              aria-label={`Waktu permainan: ${clock}`}
              style={{ color: "var(--color-text)", fontSize: "12px", fontVariantNumeric: "tabular-nums" }}
            >
              {clock}
            </time>
          </div>
        </div>

        <div className="hud-top__actions">
          <button
            type="button"
            onClick={handleSave}
            style={{
              padding: "8px var(--hud-action-padding, 12px)",
              background: "var(--hud-bg)",
              border: "1px solid rgba(245, 158, 11, 0.5)",
              borderRadius: "8px",
              color: "var(--color-primary)",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <span className="hud-top__save-icon" aria-hidden="true">
              💾{" "}
            </span>
            Simpan
          </button>
          <button
            type="button"
            onClick={() => void handleMenu()}
            style={{
              padding: "8px var(--hud-action-padding, 12px)",
              background: "var(--hud-bg)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "8px",
              color: "var(--color-text)",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            Menu
          </button>
          {/* Profile button */}
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            disabled={otherPanelOpen}
            style={{
              minWidth: "44px",
              minHeight: "44px",
              padding: "8px var(--hud-action-padding, 12px)",
              background: otherPanelOpen ? "rgba(12, 14, 20, 0.5)" : "var(--hud-bg)",
              border: otherPanelOpen ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(245, 158, 11, 0.5)",
              borderRadius: "8px",
              color: otherPanelOpen ? "var(--color-text-muted)" : "var(--color-primary)",
              fontSize: "16px",
              fontWeight: 600,
              cursor: otherPanelOpen ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            aria-label="Profil kurier"
            aria-disabled={otherPanelOpen}
            title={otherPanelOpen ? "Tidak boleh buka profil semasa panel lain terbuka" : "Profil"}
          >
            👤
          </button>
        </div>
      </div>

      {/* Level up notice */}
      {levelUpNotice && (
        <output
          style={{
            position: "fixed",
            top: "118px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "var(--hud-bg)",
            border: "1px solid rgba(245, 158, 11, 0.6)",
            borderRadius: "10px",
            padding: "10px 18px",
            color: "var(--color-primary)",
            fontSize: "16px",
            fontWeight: 700,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: 1003,
          }}
        >
          Naik ke Lv.{levelUpNotice.level}
        </output>
      )}

      <Promotion />
      <output className="mission-notice">{missionNotice?.text}</output>

      {/* Bottom */}
      {currentScene === Scene.GAME && (
        <div
          className="hud-bottom"
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            padding: "16px",
            background: "linear-gradient(0deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 100%)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
          }}
        >
          <div
            className="hud-bottom__status"
            style={{
              background: "var(--hud-bg)",
              border: isOnFoot ? "1px solid rgba(59, 130, 246, 0.4)" : "1px solid rgba(220, 38, 38, 0.4)",
              borderRadius: "var(--radius-md)",
              padding: "10px 16px",
              pointerEvents: "auto",
            }}
          >
            <p
              className="hud-bottom__mode"
              style={{ fontSize: "12px", color: "var(--color-text-muted)", margin: "0 0 2px" }}
            >
              {isOnFoot
                ? "Berjalan"
                : vehicleLabel === "basikal"
                  ? "Mengayuh basikal"
                  : `Memandu ${vehicleLabel[0].toUpperCase()}${vehicleLabel.slice(1)}`}
            </p>
            {isOnFoot && (
              <div className="hud-stamina">
                <span id="stamina-label">Stamina</span>
                <meter aria-labelledby="stamina-label" min={0} max={100} value={stamina} />
                <span aria-hidden="true">{stamina}%</span>
                <span className="hud-stamina__hint">
                  <output>{exhausted ? "Letih · Pulih hingga 30%" : ""}</output>
                  {staminaHint({ touch, exhausted, carrying: inHand(session).length > 0 })}
                </span>
              </div>
            )}
            {!isOnFoot && <p style={{ fontSize: "20px", fontWeight: 700, color: "#fff", margin: 0 }}>{speed} km/j</p>}
            {!isOnFoot && vehicle && fuelPercent !== null && (
              <div className="hud-stamina">
                <meter
                  aria-label={energy === "petrol" ? "Minyak" : "Bateri skuter"}
                  aria-valuenow={fuelPercent}
                  aria-valuetext={energy === "petrol" ? `${vehicle.fuel.toFixed(2)} liter, ${fuelPercent}%` : undefined}
                  min={0}
                  max={100}
                  low={energy ? lowEnergyPercent(energy) : undefined}
                  value={fuelPercent}
                />
                <span aria-hidden="true">
                  {energy === "petrol" ? `${vehicle.fuel.toFixed(2)} L · ` : ""}
                  {fuelPercent}%
                </span>
              </div>
            )}
            <p
              className="hud-bottom__hint"
              style={{ fontSize: "11px", color: "var(--color-text-muted)", margin: "4px 0 0" }}
            >
              {touch ? "Ketik butang tindakan" : "Tekan E"} untuk{" "}
              {isCarLike(kind) ? (isOnFoot ? "masuk" : "keluar") : isOnFoot ? "naik" : "turun"} {vehicleLabel} /
              interaksi
            </p>
          </div>

          {/* Delivery / Mission info */}
          <div
            className="hud-bottom__task"
            style={{
              background: "var(--hud-bg)",
              border: hasPacket ? "1px solid rgba(245, 158, 11, 0.5)" : "1px solid rgba(34, 197, 94, 0.4)",
              borderRadius: "var(--radius-md)",
              padding: "10px 16px",
              maxWidth: "250px",
            }}
          >
            <p
              style={{
                fontSize: "12px",
                color: hasPacket ? "var(--color-primary)" : "var(--color-text)",
                margin: "0 0 2px",
              }}
            >
              {loadingPallets
                ? `Memuat: ${session.cargo.length} palet`
                : palletPending > 0
                  ? `${palletPending} palet untuk dihantar`
                  : session.phase === "loading"
                    ? bulkPending > 0
                      ? `Memuat: ${session.cargo.length} kotak (${bulkPending} pukal)`
                      : `Memuat: ${session.cargo.length} parsel`
                    : pending.length > 0
                      ? bulkPending > 0
                        ? `${pending.length} kotak untuk dihantar (${bulkPending} pukal)`
                        : `${pending.length} parsel untuk dihantar`
                      : "Ambil parsel di gudang"}
            </p>
            {nextPacket && targetZone && (
              <>
                <p style={{ fontSize: "11px", color: "var(--color-text)", margin: "0 0 2px" }}>
                  Seterusnya: {targetZone.name}
                  {receiver && !isPallet(nextPacket) ? ` (${receiver})` : ""}
                </p>
                <p
                  className="hud-bottom__detail"
                  style={{ fontSize: "11px", color: "var(--color-text-muted)", margin: "0 0 2px" }}
                >
                  {nextPacket.trackingNumber}
                </p>
                {nextPacket.priority === "express" && (
                  <div className="express-info">
                    <span className="express-badge">EKSPRES</span>
                    {deadline !== null && <ExpressTimer key={nextPacket.id} deadline={deadline} />}
                  </div>
                )}
              </>
            )}
            {completeMessage && (
              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-text)", margin: "4px 0 0" }}>
                ✅ {completeMessage}
              </p>
            )}
            {interactionMessage &&
              (!completeMessage || interactionMessage === "Tersimpan" || interactionMessage === "Gagal menyimpan") && (
                <p style={{ fontSize: "11px", color: "var(--color-primary)", margin: "4px 0 0" }}>
                  {interactionMessage}
                </p>
              )}
            {!hasPacket && !interactionMessage && (
              <p className="hud-bottom__hint" style={{ fontSize: "12px", fontWeight: 600 }}>
                {touch ? "Masuk gudang, ketik butang tindakan di meja isihan" : "Masuk gudang, tekan E di meja isihan"}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Handover panel overlay */}
      <HandoverPanel />

      {/* Manifest summary panel overlay */}
      <ManifestSummaryPanel />

      {/* Profile panel overlay */}
      {showProfile && <ProfilePanel onClose={() => setShowProfile(false)} />}
    </div>
  );
}

export function HUD() {
  const active = useOnlineWorld((state) => state.active);
  const currentScene = useSceneStore((state) => state.currentScene);
  if (!active) return <SoloHUD />;
  if (currentScene !== Scene.GAME) return null;
  return <OnlineHUD />;
}

function OnlineHUD() {
  const { code, players, you, board, wallet, reconnecting } = useOnline();
  const [open, setOpen] = useState(false);
  const boardId = useId();
  const message = useDeliveryStore((state) => state.session.completeMessage ?? state.session.interactionMessage);
  return (
    <>
      <section className="online-room-bar" aria-label="Bilik online">
        <span>
          Bilik {code} · {players.length} pemain
          {board && wallet ? ` · ${formatRinggit(wallet.money)}` : ""}
        </span>
        {board && (
          <button type="button" aria-expanded={open} aria-controls={boardId} onClick={() => setOpen(!open)}>
            Papan bilik
          </button>
        )}
        <button type="button" onClick={returnToOnlineLobby}>
          Keluar ke lobi
        </button>
        {board && (
          <ul id={boardId} className="online-room-board" aria-label="Papan bilik" hidden={!open}>
            {players.map(({ id, name }) => {
              const entry = board.find(([playerId]) => playerId === id);
              return (
                <li key={id}>
                  {name}
                  {id === you ? " (anda)" : ""}
                  {entry ? ` · ${entry[1]} parsel · ${formatRinggit(entry[2])}` : " · Menunggu kiraan"}
                </li>
              );
            })}
          </ul>
        )}
        {reconnecting && <output className="online-room-reconnect">Menyambung semula…</output>}
        {message && <output className="online-room-message">{message}</output>}
      </section>
      <HandoverPanel />
      <ManifestSummaryPanel />
    </>
  );
}
