import { worldAudio } from "@/audio/sound";
import { JENIS_NAIK, PERLU_SERVIS, naikTaraf } from "@/bengkel/naik-taraf";
import { useSasaran } from "@/career/GarisSasaran";
import { ciriGudang, kerjayaBaharu, kunciCiri } from "@/career/ciri";
import { UPAH_HADIR, copMenunggu, hariSebenar } from "@/career/hadir";
import { type Sasaran, sasaranKini } from "@/career/sasaran";
import { playerState } from "@/components/3d/PlayerController";
import { getWorldState } from "@/components/3d/player/world-state";
import { RUPA_BAHARU } from "@/components/3d/rupa";
import { Ikon } from "@/components/Ikon";
import { shouldShowTouchControls } from "@/components/TouchJoystick";
import { inHand, takeableFromMotor } from "@/delivery/carry";
import { canCollectCustomerCod } from "@/delivery/customer";
import { EXPRESS_MIN_REPUTATION } from "@/delivery/express";
import { mudahPecah } from "@/delivery/mudah-pecah";
import { HADIAH_PERTAMA } from "@/delivery/pertama";
import { visitCod, visitPackets } from "@/delivery/visit";
import { modPenguji } from "@/dev/full-mode";
import { DELIVERY_ZONES, perluPulang, zoneById } from "@/lib/delivery-system";
import { alamatGambar } from "@/lib/gambar-sedia";
import { getar } from "@/lib/getar";
import { formatRinggit } from "@/lib/utils";
import { belokanSeterusnya } from "@/navigation/laluan";
import { laluanSemasa, sasaranNav } from "@/navigation/laluan-semasa";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Player, Vehicle } from "@/types/game";
import { VEHICLE_CATALOG, modelOf, namaKenderaan } from "@/vehicles/catalog";
import { STATION_GUIDANCE_FRACTION } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { TAHAP_GUDANG, nomborTahap } from "@/warehouse/naik-gudang";
import { pulanganKini } from "@/warehouse/pulangan";
import { syif } from "@/world/waktu-kerja";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { KadHadir } from "./KadHadir";
import { JUMLAH_LANGKAH, type Keadaan, type Langkah, langkahKini } from "./langkah";
import { JALAN_KAKI, belon, usePanduan } from "./panduan";
import { petuaSeterusnya } from "./petua";
import { mulaTutorial, petuaDibaca, tamatTutorial, useBonus, useTutorial } from "./simpanan";
import "./tutorial.css";

/** Nama dan harga kenderaan pertama untuk dikejar, sebaik sahaja tutorial tamat. */
function bakiPertama(player: Player, vehicles: readonly Vehicle[]): { nama: string; harga: string } | null {
  const s = sasaranKini({ player, vehicles, cawangan: 0 });
  return s?.id === "motor" ? { nama: s.nama, harga: formatRinggit(s.harga) } : null;
}

/** Simpang disebut dari jarak ini (m), cukup awal untuk membaca ayatnya pada laju basikal. */
const SEBUT_SIMPANG = 26;
function bacaSimpang(): "kiri" | "kanan" | undefined {
  // Kiraan yang sama dengan papan hijau, supaya Abang Din dan papan itu tidak bercanggah.
  const laluan = laluanSemasa();
  if (laluan.length < 2) return undefined;
  const { jenis, jarak } = belokanSeterusnya(laluan, getWorldState().motor.heading);
  return (jenis === "kiri" || jenis === "kanan") && jarak < SEBUT_SIMPANG ? jenis : undefined;
}

/** Laluan dikira semula di tengah simpang; ayat hanya bertukar selepas bacaan baharu kekal selama ini (ms). */
const TETAP_MS = 900;
const simpang: { kini?: "kiri" | "kanan"; baharu?: "kiri" | "kanan"; sejak: number } = { sejak: 0 };
function simpangDepan() {
  const b = bacaSimpang();
  const masa = performance.now();
  if (b !== simpang.baharu) Object.assign(simpang, { baharu: b, sejak: masa });
  if (b && !simpang.kini) simpang.kini = b;
  else if (masa - simpang.sejak > TETAP_MS) simpang.kini = b;
  return simpang.kini;
}

const jarak = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const MUKA = RUPA_BAHARU ? "/aset/din.webp" : "/aset/din-ringan.webp";
/** Pelataran tempat kenderaan diletak masih dikira gudang. */
const DEKAT_MEJA = 20;
const MEJA = DELIVERY_ZONES[0].position;
const DEKAT_PETAK = 13;

function baca(mula: { x: number; z: number }): Keadaan {
  const { session: s } = useDeliveryStore.getState();
  const { activeVehicleId, worldMinutes } = useGameStateStore.getState();
  const { motor } = getWorldState();
  const h = s.handover;
  const pulang = pulanganKini();
  const sasaran = sasaranNav();
  const tangan = s.cargo.filter((p) => inHand(s).includes(p.id));
  const dipegang = tangan.filter((p) => p.status === "out_for_delivery");
  const boleh = tangan.length > 0 ? null : takeableFromMotor(s, motor, worldMinutes);
  // Pemain boleh ke mana-mana alamat dahulu, jadi jarak diukur ke parsel sebenar dan bukan ke sasaran papan arah.
  const kePintu = (boleh ? [boleh] : dipegang).map((p) => {
    const zon = zoneById(s.targets[p.id]);
    return zon ? jarak(motor, zon.position) : Number.POSITIVE_INFINITY;
  });
  return {
    phase: s.phase,
    bergerak: jarak(playerState.getPosition(), mula) > 2.5,
    diMeja: playerState.isOnFoot() && s.nearbyZone?.type === "pickup",
    diPintu: playerState.isOnFoot() && s.nearbyZone?.type === "delivery",
    meja: s.panelOpen
      ? { diimbas: s.inbound.filter((p) => p.status !== "received").length, dimuat: s.cargo.length }
      : null,
    tangan: tangan.length > 0,
    gagal: tangan.length > 0 && dipegang.length === 0,
    pulang: perluPulang(s, worldMinutes),
    pulangan: !playerState.isOnFoot()
      ? undefined
      : pulang.ambil.length > 0
        ? "ambil"
        : pulang.sedia && jarak(playerState.getPosition(), MEJA) < DEKAT_MEJA
          ? "serah"
          : undefined,
    menunggang: !playerState.isOnFoot(),
    // Penunggang diukur ke petak di depan gudang, supaya "Dah sampai" tidak disebut dari jalan di belakangnya.
    jauhMeja: playerState.isOnFoot()
      ? jarak(playerState.getPosition(), MEJA) > JALAN_KAKI
      : !sasaran || jarak(motor, sasaran.position) > DEKAT_PETAK,
    keParkir: sasaran?.parking ? jarak(motor, sasaran.parking) : Number.POSITIVE_INFINITY,
    kePintu: Math.min(...kePintu),
    belok: playerState.isOnFoot() ? undefined : simpangDepan(),
    serahan: h
      ? {
          cod: visitCod(visitPackets(s)) > 0 && !h.codCollected,
          bukti: h.proofTaken,
          terima: canCollectCustomerCod(h.mood) || h.mood === "neighbour",
          tolak: h.mood === "refuse",
        }
      : null,
    ringkasan: !!s.summary,
    kenderaan: namaKenderaan(activeVehicleId),
  };
}

function Kad({
  kepala,
  children,
  aksi,
  kelas = "",
}: { kepala: string; children: ReactNode; aksi: ReactNode; kelas?: string }) {
  // HUD disembunyikan di belakang panel pada telefon, jadi kad keluar daripadanya selagi panel terbuka.
  const panel = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  const kad = (
    <section className={`ajar ${panel ? "ajar--panel" : kelas}`} aria-label={kepala}>
      <p className="ajar__kepala">{kepala}</p>
      <div className="ajar__isi" aria-live="polite">
        {children}
      </div>
      {aksi}
    </section>
  );
  return panel ? createPortal(kad, document.body) : kad;
}

/** Abang Din bercakap: ayat muncul huruf demi huruf dengan bunyi suara. Teks penuh sentiasa ada untuk pembaca skrin. */
function Kata({ teks }: { teks: string }) {
  const [n, setN] = useState(teks.length);
  useLayoutEffect(() => {
    if (useGameStateStore.getState().settings.reducedMotion) return setN(teks.length);
    let i = 0;
    setN(0);
    usePanduan.setState({ cakap: true });
    const id = window.setInterval(() => {
      i += 1;
      setN(i);
      if (i % 3 === 1 && /[a-z]/i.test(teks[i] ?? ""))
        worldAudio()?.note(150 + ((teks.charCodeAt(i) * 7) % 60), 0.07, 0.05, 0, undefined, 120);
      if (i < teks.length) return;
      window.clearInterval(id);
      usePanduan.setState({ cakap: false });
    }, 26);
    return () => {
      window.clearInterval(id);
      usePanduan.setState({ cakap: false });
    };
  }, [teks]);
  return (
    <p>
      <span className="din__baca">{teks}</span>
      <span aria-hidden="true">
        {teks.slice(0, n)}
        <span className="din__nanti">{teks.slice(n)}</span>
      </span>
    </p>
  );
}

function Din({ children, aksi, langkah }: { children: ReactNode; aksi?: ReactNode; langkah?: number }) {
  const panel = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  const el = useRef<HTMLElement>(null);
  // Hanya kata-kata tutorial melekat pada Abang Din; petua datang melalui telefon.
  // biome-ignore lint/correctness/useExhaustiveDependencies: portal memasang elemen baharu apabila panel dibuka.
  useLayoutEffect(() => {
    if (!langkah) return;
    belon.el = el.current;
    return () => {
      belon.el = null;
    };
  }, [langkah, panel]);
  const kad = (
    <section
      ref={el}
      className={`ajar din ${langkah ? "" : "din--petua"} ${panel ? "ajar--panel" : ""}`}
      aria-label="Abang Din"
    >
      <img className="din__muka" src={alamatGambar(MUKA)} alt="" width={96} height={96} />
      <div className="din__cakap">
        <p className="din__nama">Abang Din</p>
        <div className="ajar__isi" aria-live="polite">
          {children}
        </div>
      </div>
      {langkah && (
        <div className="din__maju">
          <span className="din__baca">
            Tutorial {langkah}/{JUMLAH_LANGKAH}
          </span>
          {Array.from({ length: JUMLAH_LANGKAH }, (_, i) => i + 1).map((i) => (
            <i key={i} data-siap={i < langkah || undefined} data-kini={i === langkah || undefined} />
          ))}
        </div>
      )}
      {aksi}
    </section>
  );
  return panel ? createPortal(kad, document.body) : kad;
}

/** Butang yang betul menyala dalam panel; panel itu sendiri tidak perlu tahu tentang tutorial. */
function nyalakan(l: Langkah | null) {
  const nama = l?.tekan;
  const butang =
    nama && nama !== "tindakan"
      ? [...document.querySelectorAll<HTMLButtonElement>(".wh-panel button, dialog button")].find(
          (b) => !b.disabled && b.textContent?.trim().startsWith(nama),
        )
      : undefined;
  for (const b of document.querySelectorAll("[data-ajak]")) if (b !== butang && b.closest(PANEL)) padam(b);
  butang?.setAttribute("data-ajak", "");
}
const PANEL = ".wh-panel, dialog";
const padam = (b: Element) => b.removeAttribute("data-ajak");

/** Langkah selesai: nada naik selangkah demi selangkah, seperti tangga nada. */
function raikan(nombor: number) {
  const hz = [523, 587, 659, 698, 784, 880, 988, 1047][nombor - 1] ?? 1047;
  worldAudio()?.note(hz, 0.16, 0.07);
  worldAudio()?.note(hz * 1.5, 0.3, 0.05, 0.09);
  getar("wang");
}

/** Tersangkut selama ini pada satu langkah: cara membuatnya disebut. Cara bergerak disebut lebih awal. */
const TERSANGKUT_MS = 6000;
const KAYU_MS = 3000;
const CEBISAN = Array.from({ length: 22 }, (_, i) => i);

/** Sebab untuk menghantar parsel kedua: kenderaan seterusnya, dan sejauh mana pemain sudah sampai. */
function Matlamat({ sasaran, baki }: { sasaran: Sasaran; baki: string[] }) {
  const wang = useGameStateStore((s) => s.player?.money ?? 0);
  return (
    <div className="raikan__sasaran">
      {sasaran.model && (
        <img src={alamatGambar(`/aset/kenderaan/kad/${sasaran.model}.webp`)} alt="" width={480} height={300} />
      )}
      <div>
        <p>
          Seterusnya: <b>{sasaran.nama}</b>
        </p>
        <div className="raikan__bar">
          <i style={{ width: `${Math.min(100, (wang / Math.max(1, sasaran.harga)) * 100)}%` }} />
        </div>
        <p>{baki.join(" · ")}</p>
      </div>
    </div>
  );
}

function Panduan() {
  const [mula] = useState(() => ({ ...playerState.getPosition() }));
  const [asal] = useState(() => useGameStateStore.getState().player?.successfulDeliveries ?? 0);
  const serahan = useGameStateStore((s) => s.player?.successfulDeliveries ?? 0);
  // Tutorial yang bersambung selepas serahan pertama tidak mengulang kad ganjaran.
  const [faham, setFaham] = useState(() => asal > 0 && !useTutorial.getState().ulang);
  const [langkah, setLangkah] = useState<Langkah | null>(null);
  const [sudahPulang, setSudahPulang] = useState(false);
  const bantu = usePanduan((s) => s.bantu);
  const ganjaran = serahan > asal && !faham;
  const tally = useDeliveryStore((s) => s.session.tally);
  const matlamat = useSasaran();
  const [hadiah, setHadiah] = useState(0);
  const diberi = useRef(false);
  useEffect(() => {
    if (!ganjaran || asal > 0 || diberi.current) return;
    diberi.current = true;
    useGameStateStore.getState().addMoney(HADIAH_PERTAMA);
    setHadiah(HADIAH_PERTAMA);
  }, [ganjaran, asal]);
  useEffect(mulaTutorial, []);
  useEffect(() => {
    const kira = () => {
      const k = langkahKini(baca(mula), shouldShowTouchControls());
      setLangkah((l) => (l?.teks === k?.teks && l?.bantu === k?.bantu && l?.tekan === k?.tekan ? l : k));
      nyalakan(k);
      if (useDeliveryStore.getState().session.summary) setSudahPulang(true);
      else if (sudahPulang) tamatTutorial();
    };
    kira();
    const id = window.setInterval(kira, 250);
    return () => window.clearInterval(id);
  }, [mula, sudahPulang]);
  useEffect(
    () => () => {
      usePanduan.setState({ langkah: null, bantu: false });
      nyalakan(null);
    },
    [],
  );
  useEffect(() => {
    const lama = usePanduan.getState().langkah;
    usePanduan.setState({ langkah: ganjaran ? null : langkah });
    if (langkah && lama && langkah.nombor > lama.nombor) raikan(lama.nombor);
  }, [langkah, ganjaran]);
  const teks = langkah?.teks;
  const kayu = !!langkah?.kayu;
  useEffect(() => {
    usePanduan.setState({ bantu: false });
    if (!teks) return;
    const id = window.setTimeout(() => usePanduan.setState({ bantu: true }), kayu ? KAYU_MS : TERSANGKUT_MS);
    return () => window.clearTimeout(id);
  }, [teks, kayu]);
  useEffect(() => {
    if (!ganjaran) return;
    for (const [i, hz] of [523, 659, 784, 1047].entries()) worldAudio()?.note(hz, 0.32, 0.07, i * 0.11);
  }, [ganjaran]);

  if (ganjaran)
    return (
      <section className="ajar raikan" aria-label="Penghantaran pertama siap">
        <div className="raikan__cebis" aria-hidden="true">
          {CEBISAN.map((i) => (
            <i key={i} style={{ "--i": i, "--x": (i * 37) % 100 } as CSSProperties} />
          ))}
        </div>
        <p className="raikan__tajuk">Penghantaran pertama siap</p>
        <p className="raikan__upah">
          <b>+{formatRinggit(tally.earned + hadiah)}</b> <span>+{tally.xp} XP</span>
        </p>
        {hadiah > 0 && <p>Termasuk {formatRinggit(hadiah)} hadiah Abang Din</p>}
        {matlamat && <Matlamat {...matlamat} />}
        <button type="button" className="ajar__tekan" onClick={() => setFaham(true)}>
          Teruskan
        </button>
      </section>
    );
  if (!langkah) return null;
  return (
    <Din
      langkah={langkah.nombor}
      aksi={
        <button type="button" className="ajar__langkau" aria-label="Langkau tutorial" onClick={tamatTutorial}>
          Langkau
        </button>
      }
    >
      <Kata teks={bantu ? langkah.bantu : langkah.teks} />
    </Din>
  );
}

/** Petua beredar sendiri selepas sempat dibaca, dan petua berikutnya menunggu supaya pemain dapat bermain dahulu. */
const PETUA_MS = 14_000;
const PETUA_SEMAK_MS = 500;
const SELANG_PETUA_MS = 60_000;

function Petua() {
  const berikut = useRef(0);
  const [papar, setPapar] = useState<{ id: string; teks: string } | null>(null);
  const sibuk = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  useEffect(() => {
    // Petua disemak semula selepas panel ditutup: nasihatnya mungkin sudah diikuti di situ.
    if (sibuk) return setPapar(null);
    const id = window.setInterval(() => {
      const { player, vehicles, activeVehicleId } = useGameStateStore.getState();
      const { session } = useDeliveryStore.getState();
      const v = activeVehicleOf(vehicles, activeVehicleId);
      if (!player || !v || session.panelOpen || session.handover || session.summary) return;
      const model = modelOf(v.id);
      const kini = model?.price ?? 0;
      const mampu = VEHICLE_CATALOG.filter(
        (m) =>
          m.price > kini &&
          m.price <= player.money &&
          (m.minLevel ?? 0) <= player.level &&
          !vehicles.some((x) => x.id === m.id && x.owned),
      ).sort((a, b) => b.price - a.price)[0];
      const gudang = TAHAP_GUDANG[nomborTahap(player) + 1];
      const naik = JENIS_NAIK.map((jenis) => naikTaraf(v, jenis))
        .flatMap((n) => (n.ok ? [n.price] : []))
        .sort((a, b) => a - b)[0];
      const petua = petuaSeterusnya(
        {
          mula: player.successfulDeliveries < 4 && kerjayaBaharu(player) ? bakiPertama(player, vehicles) : null,
          baharu: player.successfulDeliveries < 6 && kerjayaBaharu(player),
          ekspres: player.reputation >= EXPRESS_MIN_REPUTATION,
          jenis: model?.kind,
          tenagaRendah: model?.energy !== "manusia" && v.fuel < v.specs.fuelCapacity * STATION_GUIDANCE_FRACTION,
          elektrik: model?.energy === "elektrik",
          naik: naik && !kunciCiri(player, "naikKenderaan") && naik <= player.money ? formatRinggit(naik) : null,
          gudang: nomborTahap(player),
          naikGudang:
            gudang && !kunciCiri(player, ciriGudang(nomborTahap(player) + 1)) && gudang.harga <= player.money
              ? { nama: gudang.nama, harga: formatRinggit(gudang.harga) }
              : null,
          perluServis: v.condition < PERLU_SERVIS,
          terlanggar: !!useGameStateStore.getState().career.damaged,
          mudahPecah: useDeliveryStore
            .getState()
            .session.cargo.some((p) => p.status === "out_for_delivery" && !p.pecah && mudahPecah(p)),
          mampu: mampu ? { nama: mampu.name, harga: formatRinggit(mampu.price) } : null,
        },
        useTutorial.getState().petua,
      );
      // Mata pemain di jalan: hanya tenaga yang hampir habis disebut semasa memandu.
      const sibukMemandu = !playerState.isOnFoot() && petua?.id !== "tenaga";
      if (sibukMemandu || Date.now() < berikut.current) return setPapar(null);
      setPapar((l) => (l?.id === petua?.id && l?.teks === petua?.teks ? l : petua));
    }, 1500);
    return () => window.clearInterval(id);
  }, [sibuk]);
  const id = papar?.id;
  const habis = useCallback(() => {
    if (!id) return;
    petuaDibaca(id);
    berikut.current = Date.now() + SELANG_PETUA_MS;
    setPapar(null);
  }, [id]);
  useEffect(() => {
    if (!id) return;
    // Notis menyembunyikan kad ini. Masa hanya dikira semasa pemain dapat membacanya.
    let baki = PETUA_MS / PETUA_SEMAK_MS;
    const masa = window.setInterval(() => {
      if (document.querySelector(".din--petua")?.getClientRects().length === 0) return;
      baki -= 1;
      if (baki <= 0) habis();
    }, PETUA_SEMAK_MS);
    return () => window.clearInterval(masa);
  }, [id, habis]);
  if (!papar || sibuk) return null;
  return (
    <Din
      aksi={
        <button type="button" className="ajar__tekan" onClick={habis}>
          Faham
        </button>
      }
    >
      <Kata teks={papar.teks} />
    </Din>
  );
}

/** Butang di bar atas selagi bonus hari ini belum diambil. */
export function ButangBonus({ disabled }: { disabled: boolean }) {
  const { ada, buka } = useBonus();
  if (!ada) return null;
  return (
    <button
      type="button"
      className="hud-bonus"
      title="Bonus harian"
      aria-expanded={buka}
      disabled={disabled}
      onClick={() => useBonus.setState({ buka: !buka })}
    >
      <Ikon nama="hadiah" />
      <span>Bonus</span>
    </button>
  );
}

/** Kekunci yang sedang ditahan ketika kad muncul tidak menutupnya sebelum sempat dibaca. */
const MASA_BACA = 1500;

/** Bungkusan sempat terbuka dan upahnya dibaca sebelum kad ditutup. */
const BUKA_MS = 2600;

/** Cop kehadiran hari sebenar. Kad mengecil kepada butang di bar atas sebaik pemain membuat perkara lain. */
function Kehadiran({ onAmbil }: { onAmbil: () => void }) {
  const hadir = useGameStateStore((s) => s.career.hadir);
  const sibuk = useDeliveryStore(({ session: s }) => s.panelOpen || !!s.handover || !!s.summary);
  const [dibuka, setDibuka] = useState<{ ke: number; upah: number } | null>(null);
  const cop = dibuka ?? copMenunggu(hadir, hariSebenar());
  useEffect(() => {
    if (!dibuka) return;
    const id = window.setTimeout(onAmbil, BUKA_MS);
    return () => window.clearTimeout(id);
  }, [dibuka, onAmbil]);
  useEffect(() => {
    const tutup = () => useBonus.setState({ buka: false });
    if (sibuk) return tutup();
    const mula = performance.now();
    const lain = (e: Event) => {
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(".ajar--hadir, .hud-bonus")) return;
      // Pemain papan kekunci sedang menuju ke butang Ambil.
      if (e instanceof KeyboardEvent && (e.key === "Tab" || e.key === "Shift")) return;
      if (e.type === "pointerdown" || performance.now() - mula > MASA_BACA) tutup();
    };
    window.addEventListener("pointerdown", lain, true);
    window.addEventListener("keydown", lain, true);
    return () => {
      window.removeEventListener("pointerdown", lain, true);
      window.removeEventListener("keydown", lain, true);
    };
  }, [sibuk]);
  if (!cop || sibuk) return null;
  return (
    <Kad
      kelas="ajar--hadir kertas"
      kepala={dibuka ? `Anda dapat ${formatRinggit(dibuka.upah)}` : "Bungkusan hari ini sudah sampai"}
      aksi={
        dibuka ? null : (
          <button
            type="button"
            className="ajar__tekan"
            onClick={() => {
              const upah = useGameStateStore.getState().ambilHadir();
              if (!upah) return onAmbil();
              for (const [i, hz] of [392, 523, 659, 784, 1047].entries()) worldAudio()?.note(hz, 0.22, 0.07, i * 0.08);
              getar("wang");
              setDibuka({ ke: cop.ke, upah });
            }}
          >
            Ambil {formatRinggit(cop.upah)}
          </button>
        )
      }
    >
      <KadHadir terkumpul={cop.ke} menunggu dibuka={!!dibuka} />
      <p>
        {dibuka
          ? `Esok: ${formatRinggit(UPAH_HADIR[(dibuka.ke + 1) % UPAH_HADIR.length])}. Jumpa lagi!`
          : "Terlepas sehari? Bungkusan seterusnya tetap menunggu."}
      </p>
    </Kad>
  );
}

/** Solo sahaja. Kurier baharu mendapat tutorial; selepas itu setiap ciri diterangkan sekali apabila ia muncul. */
export function Tutorial() {
  const { selesai, mula, ulang } = useTutorial();
  const [baharu] = useState(() => (useGameStateStore.getState().player?.successfulDeliveries ?? 0) === 0);
  const malam = useGameStateStore((s) => syif(s.worldMinutes) === "malam");
  const [hadir, setHadir] = useState(false);
  const sudahAmbil = useCallback(() => setHadir(false), []);
  useEffect(() => {
    const semak = () => setHadir(!!copMenunggu(useGameStateStore.getState().career.hadir, hariSebenar()));
    semak();
    // Tab yang dibiarkan terbuka semalaman disemak semula apabila pemain kembali.
    document.addEventListener("visibilitychange", semak);
    return () => document.removeEventListener("visibilitychange", semak);
  }, []);
  const buka = useBonus((s) => s.buka);
  const panduan = !selesai && (baharu || mula || ulang);
  const ada = hadir && !modPenguji && !panduan;
  useEffect(() => {
    useBonus.setState({ ada, buka: ada });
    return () => useBonus.setState({ ada: false });
  }, [ada]);
  if (modPenguji || (malam && panduan)) return null;
  if (panduan) return <Panduan />;
  return ada && buka ? <Kehadiran onAmbil={sudahAmbil} /> : <Petua />;
}
