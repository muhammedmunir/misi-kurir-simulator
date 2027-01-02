import { ButangAcara, PanelAcara, useAcara } from "@/acara/PanelAcara";
import { acaraMusim } from "@/acara/acara";
import { ButangBandar, NotisBandar, PanelBandar } from "@/bandar/PanelBandar";
import { useBandar } from "@/bandar/bandar";
import { ButangLumba, KadLumba, KiraanLumba, PanelLumba } from "@/cabaran/LumbaRisalah";
import { KadPendek, KiraanPendek, PanelPendek } from "@/cabaran/PanelPendek";
import { batalLumba, useLumba } from "@/cabaran/lumba";
import { tamatPendek, usePendek } from "@/cabaran/pendek";
import { GarisSasaran } from "@/career/GarisSasaran";
import { Promotion } from "@/career/Promotion";
import { dibukaAntara } from "@/career/ciri";
import { reputationStars } from "@/career/reputation";
import { hadiahLevel } from "@/career/tahap";
import { ButangMesej, PanelMesej, useMesej } from "@/cerita/Mesej";
import { HandoverPanel } from "@/delivery/HandoverPanel";
import { ManifestSummaryPanel } from "@/delivery/ManifestSummaryPanel";
import { ProfilePanel } from "@/delivery/ProfilePanel";
import { isBulk } from "@/delivery/bulk";
import { inHand } from "@/delivery/carry";
import { expressDeadline } from "@/delivery/express";
import { kenderaanPesanan } from "@/delivery/makanan";
import { isPallet } from "@/delivery/pallet";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { useSlip } from "@/delivery/slip-pulangan";
import { ButangKamera } from "@/foto/ModFoto";
import { GanjaranSerahan } from "@/gaya/GanjaranSerahan";
import { MataGaya } from "@/gaya/MataGaya";
import { nextPending, nextTargetZone, pendingCargo, perluPulang } from "@/lib/delivery-system";
import { type ButtonInfo, PERLU_DIBACA } from "@/lib/interact-button";
import { useOnline } from "@/lib/online-client";
import { returnToOnlineLobby, useOnlineWorld } from "@/lib/online-world";
import { setProfileOpen } from "@/lib/profile-panel";
import { useSembang } from "@/lib/sembang";
import { formatRinggit } from "@/lib/utils";
import { ButangPesanan, NotisPesanan, PanelPesanan, usePesanan } from "@/malam/AppPesanan";
import { kunciMakanan } from "@/malam/pesanan";
import { useTamat } from "@/malam/tamat";
import { useTempat } from "@/malam/tempat";
import { NotisMinggu, SelarasGotong } from "@/minggu/PanelMinggu";
import { ButangRadio, PanelRadio } from "@/radio/PanelRadio";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { TAB_LAIN } from "@/save/tab";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { ButangBonus, Tutorial } from "@/tutorial/Tutorial";
import { usePanduan } from "@/tutorial/panduan";
import { Scene } from "@/types/scene";
import { isCarLike, modelOf, namaKenderaan, sebutKenderaan } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { lowEnergyPercent } from "@/vehicles/energy";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { speedKmh } from "@/vehicles/motor-physics";
import { gantiUmum, sebut } from "@/vehicles/sebutan";
import { pulanganKini } from "@/warehouse/pulangan";
import { MINIT_SYIF, kenderaanMalam, syif } from "@/world/waktu-kerja";
import { useCallback, useEffect, useId, useState } from "react";
import { playerState, readActionButton } from "./3d/PlayerController";
import { tukarPandangan, usePandanganPenunggang } from "./3d/player/kamera-penunggang";
import { jarakKenderaan, keKenderaan } from "./3d/player/ke-kenderaan";
import { RUPA_BAHARU } from "./3d/rupa";
import { AppTelefon } from "./AppTelefon";
import { Ikon } from "./Ikon";
import { ButangIsyarat, NotisIsyarat, PilihIsyarat } from "./IsyaratBilik";
import { Meter, meterDigital } from "./Meter";
import { BarisPanggilan, NotisPanggilan } from "./PanggilanPelanggan";
import { ButangSembang, KotakSembang, NotisSembang } from "./Sembang";
import { shouldShowTouchControls } from "./TouchJoystick";
import { CipSyif, NotisMusim, NotisSyif, TamatKerja } from "./WaktuKerja";
import { staminaHint } from "./stamina-hint";
import "./hud.css";

const dua = (n: number) => String(Math.floor(n)).padStart(2, "0");
const jam = (minit: number) => `${dua(minit / 60)}:${dua(minit % 60)}`;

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

/** Label butang sentuh ditulis dengan huruf besar; gesaan papan kekunci memakai ayat biasa. */
const ayat = (label: string) => (label === label.toUpperCase() ? label[0] + label.slice(1).toLowerCase() : label);

function gesaan(): ButtonInfo | null {
  const b = readActionButton();
  return b.enabled || PERLU_DIBACA.has(b.label) ? b : null;
}

/** Gesaan tindakan, mod pergerakan dan tugasan semasa. Sama dalam permainan solo dan online. */
function HudBawah({ panelTerbuka }: { panelTerbuka: boolean }) {
  const session = useDeliveryStore((s) => s.session);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const online = useOnlineWorld((s) => s.active);
  const model = vehicle ? modelOf(vehicle.id) : undefined;
  const energy = model?.energy;
  const kind = model?.kind;
  const fuelPercent =
    vehicle && vehicle.specs.fuelCapacity > 0
      ? Math.floor(Math.min(1, Math.max(0, vehicle.fuel / vehicle.specs.fuelCapacity)) * 100)
      : null;

  const pending = pendingCargo(session);
  const memuat = session.phase === "loading";
  const muatan = memuat ? session.cargo : pending;
  const pukal = muatan.filter(isBulk).length;
  const palet = muatan.filter(isPallet).length;
  // Lori boleh membawa palet bersama parsel biasa.
  const sebutan =
    palet > 0
      ? palet === muatan.length
        ? { bil: `${palet} palet`, butir: "" }
        : { bil: `${muatan.length} muatan`, butir: ` (${palet} palet)` }
      : pukal > 0
        ? { bil: `${muatan.length} kotak`, butir: ` (${pukal} pukal)` }
        : { bil: `${muatan.length} parsel`, butir: "" };
  const gagal = session.cargo.filter((p) => p.status === "failed").length;
  const jenis = namaKenderaan(vehicle?.id);
  const vehicleLabel = sebut(jenis);
  const hasPacket = pending.length > 0 || memuat;
  // Dilanggan sebagai syif, bukan minit, supaya HUD tidak dilukis semula setiap setengah saat.
  const kini = useGameStateStore((s) => syif(s.worldMinutes));
  const waktu = MINIT_SYIF[kini];
  const rehat = kini === "malam" && !kenderaanMalam(kind);
  const hantarMakanan = useGameStateStore((s) => !kunciMakanan(s.player)) && kenderaanPesanan(kind);
  const pulang = perluPulang(session, waktu);
  // Parsel pulangan di tangan dibawa ke meja, bukan ke alamat yang tertulis padanya.
  const [balik, setBalik] = useState(0);
  const nextPacket = balik ? null : nextPending(session, waktu);
  const targetZone = nextTargetZone(session, waktu);
  const receiver = nextPacket ? distinctReceiverName(targetZone?.name, nextPacket.receiverName) : null;
  const deadline = nextPacket ? expressDeadline(nextPacket) : null;
  const { interactionMessage } = session;
  const kiriman = useTempat((s) => s.kiriman);
  const pesanan = useTempat((s) => s.pesanan);
  const lumba = useLumba((s) => ["sedia", "kira", "lumba"].includes(s.fasa));
  const pendek = usePendek((s) => s.fasa !== "tiada");

  const [touch] = useState(shouldShowTouchControls);
  const [isOnFoot, setIsOnFoot] = useState(() => playerState.isOnFoot());
  const [speed, setSpeed] = useState(() => speedKmh(playerState.getSpeed()));
  const [stamina, setStamina] = useState(() => Math.ceil(playerState.getStamina().value));
  const [exhausted, setExhausted] = useState(() => playerState.getStamina().exhausted);
  const [prompt, setPrompt] = useState(gesaan);
  const [jauh, setJauh] = useState<number | null>(null);
  const ajak = usePanduan((s) => s.langkah?.tekan === "tindakan");
  const dariMata = usePandanganPenunggang((s) => s.pilih);

  // Poll game state at 10 Hz so the status card tracks mounting/dismounting and
  // live speed without subscribing to the render loop.
  useEffect(() => {
    const id = window.setInterval(() => {
      setIsOnFoot(playerState.isOnFoot());
      const d = jarakKenderaan();
      setJauh(d === null ? null : Math.round(d));
      setSpeed(speedKmh(playerState.getSpeed()));
      const nextStamina = playerState.getStamina();
      setStamina(Math.ceil(nextStamina.value));
      setExhausted(nextStamina.exhausted);
      const p = pulanganKini();
      setBalik(p.sedia ? p.perlu.length : 0);
      setPrompt((lama) => {
        const kini = gesaan();
        return kini?.label === lama?.label && kini?.enabled === lama?.enabled ? lama : kini;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      {prompt && !touch && !panelTerbuka && (
        <p
          className="hud-gesaan"
          data-mati={!prompt.enabled || undefined}
          data-ajak={(ajak && prompt.enabled) || undefined}
          data-penunggang={(!isOnFoot && dariMata && RUPA_BAHARU) || undefined}
        >
          {prompt.enabled && <kbd>E</kbd>}
          {gantiUmum(ayat(prompt.label), vehicleLabel)}
        </p>
      )}

      <div className="hud-bottom">
        <div
          className="hud-bottom__status"
          data-tunggang={!isOnFoot || undefined}
          data-tenang={(isOnFoot && stamina >= 100 && !exhausted) || undefined}
          data-penunggang={(dariMata && RUPA_BAHARU) || undefined}
        >
          <p className="hud-bottom__mode">
            {isOnFoot
              ? "Berjalan"
              : jenis === "basikal"
                ? "Mengayuh basikal"
                : `Memandu ${vehicleLabel[0].toUpperCase()}${vehicleLabel.slice(1)}`}
          </p>
          {!isOnFoot && <Meter laju={speed} had={speedKmh(model?.topSpeed || 14)} digital={meterDigital(model)} />}
          {!isOnFoot && !touch && (
            <button
              type="button"
              className="hud-pandangan"
              aria-label="Pandangan penunggang"
              aria-keyshortcuts="v"
              aria-pressed={dariMata}
              title={dariMata ? "Pandangan dari belakang (V)" : "Pandangan penunggang (V)"}
              onClick={(e) => {
                tukarPandangan();
                e.currentTarget.blur();
              }}
            >
              <Ikon nama="mata" />
              <kbd>V</kbd>
            </button>
          )}
          {!isOnFoot && !touch && <ButangRadio />}
          {isOnFoot && !touch && jauh !== null && (
            <button
              type="button"
              className="hud-pandangan hud-pandangan--ke"
              aria-label={`Pergi ke ${vehicleLabel}`}
              aria-keyshortcuts="f"
              onClick={(e) => {
                keKenderaan();
                e.currentTarget.blur();
              }}
            >
              <Ikon nama={jenis} />
              <span>{`Ke ${vehicleLabel}, ${jauh} m`}</span>
              <kbd>F</kbd>
            </button>
          )}
          {isOnFoot && (
            <div className="hud-stamina">
              <span id="stamina-label">Tenaga</span>
              <meter aria-labelledby="stamina-label" min={0} max={100} low={30} value={stamina} />
              <span aria-hidden="true">{stamina}%</span>
              <span className="hud-stamina__hint">
                <output>{exhausted ? "Letih · Pulih hingga 30%" : ""}</output>
                {staminaHint({ touch, exhausted, carrying: inHand(session).length > 0 })}
              </span>
            </div>
          )}
          {!isOnFoot && vehicle && fuelPercent !== null && (
            <div className="hud-stamina">
              <Ikon nama={energy === "petrol" ? "minyak" : "bateri"} saiz={16} />
              <meter
                aria-label={energy === "petrol" ? "Minyak" : "Bateri skuter"}
                aria-valuenow={fuelPercent}
                aria-valuetext={energy === "petrol" ? `${vehicle.fuel.toFixed(2)} liter, ${fuelPercent}%` : undefined}
                min={0}
                max={100}
                low={energy ? lowEnergyPercent(energy) : undefined}
                value={fuelPercent}
              />
              <span aria-hidden="true">{energy === "petrol" ? `${vehicle.fuel.toFixed(1)} L` : `${fuelPercent}%`}</span>
            </div>
          )}
          <p className="hud-bottom__hint">
            {touch ? "Ketik butang tindakan" : "Tekan E"} untuk{" "}
            {isCarLike(kind) ? (isOnFoot ? "masuk" : "keluar") : isOnFoot ? "naik" : "turun"} {vehicleLabel} / interaksi
          </p>
        </div>

        {pendek ? (
          <KadPendek />
        ) : lumba ? (
          <KadLumba />
        ) : (
          <div className="hud-bottom__task" data-aktif={hasPacket || undefined}>
            <p className="hud-bottom__kira">
              <Ikon nama={!hasPacket && rehat ? "rumah" : "parsel"} saiz={18} />
              <span>
                {memuat
                  ? `Memuat: ${sebutan.bil}${sebutan.butir}`
                  : balik
                    ? `Pulangkan ${balik} parsel ke gudang`
                    : nextPacket?.acara
                      ? `${pending.length} ${acaraMusim(nextPacket.acara)?.barang ?? "barang"} untuk dihantar`
                      : nextPacket?.makanan
                        ? nextPacket.khas
                          ? "Kiriman pelanggan"
                          : "Pesanan makanan"
                        : pending.length > 0
                          ? `${sebutan.bil} untuk dihantar${sebutan.butir}`
                          : session.phase === "returning"
                            ? gagal
                              ? `Pulangkan ${gagal} parsel ke gudang`
                              : "Semua parsel selesai"
                            : pesanan
                              ? `Ambil makanan di ${pesanan.gerai.nama}`
                              : rehat
                                ? "Gudang buka 8 pagi"
                                : kiriman
                                  ? `Ambil kiriman ${kiriman.nama}`
                                  : "Ambil parsel di gudang"}
              </span>
            </p>
            {pulang && !balik && (
              <p className="hud-bottom__pulang">Alamat sudah tutup. Bawa balik parsel ke gudang sebelum 9 malam.</p>
            )}
            {nextPacket && targetZone && (
              <>
                <p className="hud-bottom__seterusnya">
                  Seterusnya: {targetZone.name}
                  {receiver && !isPallet(nextPacket) && !targetZone.name.includes(receiver) ? ` (${receiver})` : ""}
                </p>
                {!online && <BarisPanggilan zoneId={targetZone.id} />}
                <p className="hud-bottom__detail">{nextPacket.trackingNumber}</p>
                {nextPacket.priority === "express" && (
                  <div className="express-info">
                    <span className="express-badge">EKSPRES</span>
                    {deadline !== null && <ExpressTimer key={nextPacket.id} deadline={deadline} />}
                  </div>
                )}
              </>
            )}
            {!hasPacket && !interactionMessage && (
              <p className="hud-bottom__petunjuk">
                {session.phase === "returning"
                  ? balik
                    ? "Pulangkan parsel di meja isihan."
                    : gagal
                      ? sebutKenderaan("Di gudang, ambil parsel dari motor dan bawa ke meja isihan", vehicle?.id)
                      : "Pulang ke gudang dan tutup manifest di meja isihan"
                  : pesanan
                    ? `Untuk ${pesanan.pesanan.zon.name}. Berjalan ke kaunter gerai`
                    : kiriman && !rehat
                      ? "Berjalan ke pintunya, kemudian ambil barang"
                      : rehat
                        ? online
                          ? "Singgah di gerai sementara menunggu pagi"
                          : hantarMakanan
                            ? "Tekan Pesanan untuk hantar makanan hingga 1 pagi, atau tidur di bilik sewa"
                            : "Tidur di bilik sewa, atau singgah di bengkel dan gerai"
                        : touch
                          ? "Masuk gudang, ketik butang tindakan di meja isihan"
                          : "Masuk gudang, tekan E di meja isihan"}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

type NaikLevel = { level: number; wang: number; dibuka: string[] };
const wangLevel = (dari: number, ke: number): number => {
  let jumlah = 0;
  for (let l = dari + 1; l <= ke; l++) jumlah += hadiahLevel(l);
  return jumlah;
};
/** Penyambung sifar lebar selepas sempang: nama seperti "E-Skuter Gen-2" tidak terputus kepada dua baris. */
const utuh = (nama: string) => nama.replaceAll("-", "-\u2060");
const ringkasDibuka = (nama: string[]): string =>
  nama.length > 2 ? `${utuh(nama[0])} dan ${nama.length - 1} lagi` : nama.map(utuh).join(" dan ");

function SoloHUD() {
  const navigate = useSceneStore((s) => s.navigate);
  const currentScene = useSceneStore((s) => s.currentScene);
  const player = useGameStateStore((s) => s.player);
  const missionNotice = useGameStateStore((s) => s.missionNotice);
  const clock = useGameStateStore((s) => jam(s.worldMinutes));
  const session = useDeliveryStore((s) => s.session);
  const panelOpen = useDeliveryStore((s) => s.session.panelOpen);
  const fuelOpen = useFuelStation((s) => s.station !== null);
  const chargeOpen = useCharging((s) => s.station !== null);
  const ringkasan = useTamat((s) => s.ringkasan !== null);
  const tempatBuka = useTempat((s) => s.buka !== null);
  const lumbaBuka = useLumba((s) => s.buka);
  const pendekBuka = usePendek((s) => s.buka);
  const pendek = usePendek((s) => s.fasa !== "tiada");
  const berlumba = useLumba((s) => ["sedia", "kira", "lumba"].includes(s.fasa)) || pendek;
  const mesejBuka = useMesej((s) => s.buka);
  const pesananBuka = usePesanan((s) => s.buka);
  const acaraBuka = useAcara((s) => s.buka);
  const bandarBuka = useBandar((s) => s.buka);
  const otherPanelOpen =
    acaraBuka ||
    bandarBuka ||
    lumbaBuka ||
    pendekBuka ||
    mesejBuka ||
    pesananBuka ||
    panelOpen ||
    fuelOpen ||
    chargeOpen ||
    tempatBuka ||
    !!session.handover;
  const kenderaan = useGameStateStore((s) => s.activeVehicleId);
  const interactionMessage = session.interactionMessage && sebutKenderaan(session.interactionMessage, kenderaan);
  const completeMessage = session.completeMessage;
  const slip = useSlip((s) => s.slip);

  const [levelUpNotice, setLevelUpNotice] = useState<NaikLevel | null>(null);
  const [showProfile, setShowProfile] = useState(false);

  // Detect level up via a reactive subscription (immediate, not interval-delayed).
  // The first time a player appears (e.g. after a save load) only records the
  // level; a level that arrives with a save must not trigger a notice.
  useEffect(() => {
    let lastLevel: number | null = null;
    let kurier: string | undefined;
    const unsub = useGameStateStore.subscribe((state) => {
      const p = state.player;
      if (!p) {
        lastLevel = null;
        return;
      }
      if (lastLevel === null || p.id !== kurier) {
        lastLevel = p.level;
        kurier = p.id;
        return;
      }
      if (p.level > lastLevel) {
        const dari = lastLevel;
        // Beberapa level sekali gus, atau level baharu semasa notis masih dipaparkan, digabungkan menjadi satu.
        setLevelUpNotice((prev) => ({
          level: p.level,
          wang: (prev?.wang ?? 0) + wangLevel(dari, p.level),
          dibuka: [...(prev?.dibuka ?? []), ...dibukaAntara(dari, p.level, p)],
        }));
      }
      lastLevel = p.level;
    });
    return unsub;
  }, []);

  // Telefon menyorokkan notis di belakang panel serah terima, jadi masanya hanya bermula selepas panel ditutup.
  const serahan = !!session.handover;

  // Notis yang menyebut apa yang dibuka perlu dibaca, jadi ia tinggal lebih lama.
  useEffect(() => {
    if (!levelUpNotice || serahan || tempatBuka) return;
    const t = window.setTimeout(() => setLevelUpNotice(null), levelUpNotice.dibuka.length ? 6500 : 3500);
    return () => window.clearTimeout(t);
  }, [levelUpNotice, serahan, tempatBuka]);

  useEffect(() => {
    if (!missionNotice || serahan || levelUpNotice) return;
    const id = window.setTimeout(() => useGameStateStore.setState({ missionNotice: null }), 5500);
    return () => window.clearTimeout(id);
  }, [missionNotice, serahan, levelUpNotice]);

  // Profile panel: stop player movement while open
  useEffect(() => {
    setProfileOpen(showProfile);
    return () => setProfileOpen(false);
  }, [showProfile]);

  if (!player || currentScene !== Scene.GAME) return null;

  const handleMenu = async () => {
    batalLumba();
    tamatPendek();
    // Tunggu simpanan selesai sebelum keluar ke menu. Jika gagal, permainan
    // masih dalam memori: tetap keluar dan menu utama memaklumkan kegagalan.
    await saveNow(saveBackends.current, Date.now());
    // HUD kekal dipasang di belakang menu, jadi panel ini mesti ditutup sendiri.
    setShowProfile(false);
    navigate(Scene.MENU);
  };

  const lain = otherPanelOpen || showProfile || !!session.summary;
  // Kerja sebenar berhenti semasa cabaran pendek, jadi panelnya tidak boleh dibuka.
  const tutupApp = lain || ringkasan || pendek;
  const stars = reputationStars(player.reputation);

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-top__status" data-profil>
          <button
            type="button"
            className="hud-top__profil"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowProfile(true);
            }}
            disabled={otherPanelOpen || ringkasan || pendek}
            aria-label="Profil kurier"
            title={otherPanelOpen || ringkasan ? "Tutup panel lain dahulu" : "Profil kurier"}
          >
            <Ikon nama="orang" />
          </button>
          <div className="hud-top__balance">
            <span>{formatRinggit(player.money)}</span>
            <time dateTime={clock} aria-label={`Waktu permainan: ${clock}`}>
              {clock}
            </time>
          </div>
          {!pendek && <CipSyif />}
          <div className="hud-top__level">
            <span>Lv.{player.level}</span>
            <div className="hud-top__xp" aria-label={`XP ${player.xp} daripada ${player.xpToNext}`}>
              <div style={{ width: `${(player.xp / player.xpToNext) * 100}%` }} />
            </div>
            <div className="hud-top__reputation" aria-label={`Reputasi ${player.reputation} daripada 100`}>
              {["star-0", "star-1", "star-2", "star-3", "star-4"].map((key, i) => (
                <span key={key} data-isi={i < stars || undefined}>
                  <Ikon nama="bintang" saiz={12} />
                </span>
              ))}
            </div>
          </div>
          {!pendek && <GarisSasaran />}
        </div>

        <div className="hud-top__actions">
          <ButangBonus disabled={otherPanelOpen || pendek} />
          <AppTelefon>
            <ButangAcara disabled={tutupApp} />
            <ButangMesej disabled={tutupApp} />
            <ButangPesanan disabled={tutupApp} />
            <ButangLumba disabled={tutupApp} />
            <ButangBandar disabled={tutupApp} />
            <ButangKamera disabled={lain || ringkasan} />
          </AppTelefon>
          <button type="button" onClick={() => void handleMenu()} title="Simpan dan buka menu">
            <Ikon nama="menu" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      <div className="hud-notis">
        {!showProfile && !tempatBuka && !ringkasan && <Tutorial />}
        {!pendek && <NotisSyif />}
        {!berlumba && <NotisMusim halang={lain || ringkasan} />}
        {!berlumba && <NotisMinggu halang={lain || ringkasan} />}
        {!berlumba && <NotisBandar />}
        <NotisIsyarat />
        {!pendek && <NotisPanggilan />}
        {!pendek && <NotisPesanan />}
        {levelUpNotice && !tempatBuka && (
          <output className="notis" data-jenis="naik">
            <span>Naik ke Lv.{levelUpNotice.level}</span>
            <span className="notis__hadiah">
              +{formatRinggit(levelUpNotice.wang)}
              {levelUpNotice.dibuka.length > 0 && ` · Dibuka: ${ringkasDibuka(levelUpNotice.dibuka)}`}
            </span>
          </output>
        )}
        {missionNotice?.text && (
          <output className="notis" data-jenis="misi">
            {missionNotice.text}
          </output>
        )}
        <Promotion tunggu={lain || ringkasan || !!levelUpNotice || !!missionNotice || !!completeMessage} />
        {completeMessage && !slip && (
          <output className="notis" data-jenis="siap">
            <Ikon nama="siap" />
            <span>{completeMessage}</span>
          </output>
        )}
        {/* Panel gudang memaparkan mesejnya sendiri. */}
        {interactionMessage &&
          !slip &&
          !session.panelOpen &&
          (!completeMessage || ["Tersimpan", "Gagal menyimpan", TAB_LAIN].includes(interactionMessage)) && (
            <output
              className="notis"
              data-jenis={["Gagal menyimpan", TAB_LAIN].includes(interactionMessage) ? "ralat" : undefined}
            >
              {interactionMessage}
            </output>
          )}
        {!lain && !ringkasan && <MataGaya />}
      </div>
      <TamatKerja halang={lain} />
      <HudBawah panelTerbuka={otherPanelOpen || showProfile} />

      <HandoverPanel />
      <GanjaranSerahan />
      <ManifestSummaryPanel />
      <SelarasGotong />
      <KiraanLumba />
      <KiraanPendek />
      {lumbaBuka && <PanelLumba />}
      {pendekBuka && <PanelPendek />}
      {mesejBuka && <PanelMesej />}
      {pesananBuka && <PanelPesanan />}
      <PanelRadio />
      {acaraBuka && <PanelAcara />}
      <PanelBandar />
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
  const [isyarat, setIsyarat] = useState(false);
  const isyaratId = useId();
  const bolehSembang = useSembang((s) => s.boleh) && players.length > 1;
  const [sembang, setSembang] = useState(false);
  const sembangId = useId();
  const togolSembang = useCallback((v: boolean) => {
    setSembang(v);
    setIsyarat(false);
    setOpen(false);
  }, []);
  const { completeMessage, interactionMessage } = useDeliveryStore((state) => state.session);
  const kenderaan = useGameStateStore((s) => s.activeVehicleId);
  const message = completeMessage ?? (interactionMessage && sebutKenderaan(interactionMessage, kenderaan));
  const serahan = useDeliveryStore((state) => !!state.session.handover);
  const isi = useFuelStation((s) => s.station !== null);
  const cas = useCharging((s) => s.station !== null);
  const tempat = useTempat((s) => s.buka !== null);
  const panel = isi || cas || tempat;
  const clock = useGameStateStore((s) => jam(s.worldMinutes));
  return (
    <>
      <section className="online-room-bar" aria-label="Bilik online">
        <div className="hud-top__status">
          <div className="hud-top__balance">
            <span>{board && wallet ? formatRinggit(wallet.money) : `Bilik ${code}`}</span>
            <time dateTime={clock} aria-label={`Waktu permainan: ${clock}`}>
              {clock}
            </time>
          </div>
          <CipSyif />
          <p className="online-room-kod">
            {board && wallet ? `Bilik ${code} · ` : ""}
            {players.length} pemain
          </p>
        </div>
        <div className="hud-top__actions">
          {board && (
            <button
              type="button"
              title="Papan bilik"
              aria-expanded={open}
              aria-controls={boardId}
              onClick={() => {
                setOpen(!open);
                setIsyarat(false);
                setSembang(false);
              }}
            >
              <Ikon nama="ramai" />
              <span>Papan bilik</span>
            </button>
          )}
          {players.length > 1 && (
            <ButangIsyarat
              id={isyaratId}
              buka={isyarat}
              onBuka={(v) => {
                setIsyarat(v);
                setOpen(false);
                setSembang(false);
              }}
            />
          )}
          {bolehSembang && <ButangSembang id={sembangId} buka={sembang} onBuka={togolSembang} />}
          <ButangKamera disabled={serahan} />
          <button type="button" title="Keluar ke lobi" onClick={returnToOnlineLobby}>
            <Ikon nama="kembali" />
            <span>Keluar ke lobi</span>
          </button>
        </div>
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
        {isyarat && players.length > 1 && <PilihIsyarat id={isyaratId} onTutup={() => setIsyarat(false)} />}
        {sembang && bolehSembang && <KotakSembang id={sembangId} onTutup={() => setSembang(false)} />}
        <div className="hud-notis">
          <NotisSyif online />
          {reconnecting && <output className="notis">Menyambung semula…</output>}
          <NotisIsyarat />
          {!sembang && <NotisSembang />}
          {message && <output className="notis">{message}</output>}
        </div>
      </section>
      <div className="hud">
        <HudBawah panelTerbuka={serahan || panel} />
      </div>
      <HandoverPanel />
      <ManifestSummaryPanel />
    </>
  );
}
