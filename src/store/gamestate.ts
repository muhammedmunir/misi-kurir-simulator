import { JUMLAH_ACARA, acaraKini, catatSampai, kemajuanAcara } from "@/acara/acara";
import { rememberAudio } from "@/audio/preferences";
import { ingatTopi, kosTopi, kunciAcara, kunciAkaun, kunciPenyokong, kunciTopi } from "@/bengkel/kedai-topi";
import { type JenisNaik, hauskan, kosServis, naikTaraf } from "@/bengkel/naik-taraf";
import { peringkatDicapai } from "@/bersama/gotong";
import { ciriGudang, kunciCiri } from "@/career/ciri";
import { copMenunggu, hariSebenar } from "@/career/hadir";
import { kunjungan } from "@/career/langganan";
import {
  type Career,
  type MissionEvent,
  advanceMission,
  careerForMinutes,
  isMissionComplete,
  missionLabels,
  nextDay,
  progressCareer,
} from "@/career/missions";
import { applyDeliveryOutcome } from "@/career/reputation";
import { naikXP } from "@/career/tahap";
import { babSeterusnya } from "@/cerita/cerita";
import { flushVehicleDistance, parkActiveAtWarehouse, playerState } from "@/components/3d/PlayerController";
import { courierLookOf, isLookCode, lookCode } from "@/data/courier-look";
import { STARTING_MONEY, VEHICLE_PRICES } from "@/data/economy";
import { inHand } from "@/delivery/carry";
import { jedaMasa } from "@/delivery/express";
import { BILANGAN_SET, ingatRupa, kosRupa } from "@/kedai-rupa/barang-rupa";
import { bayarHaus, bolehBayarHaus, catatCas } from "@/lib/haus-online";
import { bilikTanpaHaus, useOnlineWorld } from "@/lib/online-world";
import { formatRinggit, generateId, keSen } from "@/lib/utils";
import { useTempat } from "@/malam/tempat";
import {
  ACARA_MINGGU,
  SYARAT_GOTONG,
  WANG_GOTONG,
  kemajuanMinggu,
  mingguAktif,
  mingguSelesai,
  tambahMinggu,
} from "@/minggu/minggu";
import { type GayaTopi, KOD_ASAL, kodTopi } from "@/online/gaya-topi";
import { useDeliveryStore } from "@/store/delivery";
import { createSettings, ingatPaparan } from "@/store/settings";
import type { Delivery, GameSettings, Manifest, Player, Vehicle } from "@/types/game";
import { PETROL_PRICE_PER_L, SCOOTER_ID, modelOf } from "@/vehicles/catalog";
import { chargeTick, swapCost } from "@/vehicles/charging";
import { consumeEnergy, lowEnergyPercent, refillCost } from "@/vehicles/energy";
import { activeVehicleOf, buyVehicle, canSwitchVehicle, newGameVehicles } from "@/vehicles/garage";
import { SCOOTER_BASE_ACCEL, type ScooterUpgradeKind, applyScooterUpgrade } from "@/vehicles/scooter-economy";
import { TAHAP_GUDANG, nomborTahap } from "@/warehouse/naik-gudang";
import { MINUTES_PER_DAY, START_MINUTES, advanceTime } from "@/world/daytime";
import type { Musim } from "@/world/musim";
import { namaPenerima } from "@/world/premises";
import { create } from "zustand";

export { createSettings };

// ─── Default / factory ────────────────────────────────────────────

export function createPlayer(name = "Pelanggan"): Player {
  const now = Date.now();
  return {
    id: generateId(),
    name,
    level: 1,
    xp: 0,
    xpToNext: 100,
    reputation: 0,
    money: STARTING_MONEY,
    totalDeliveries: 0,
    successfulDeliveries: 0,
    failedDeliveries: 0,
    totalEarnings: 0,
    currentVehicleId: null,
    unlockedAreas: ["bandar", "perumahan"],
    createdAt: now,
    updatedAt: now,
  };
}

// ─── Default vehicles ─────────────────────────────────────────────

export const DEFAULT_VEHICLES: Vehicle[] = [
  {
    id: "gen-2-matic",
    name: "Skuter Gen-2",
    type: "matic",
    price: VEHICLE_PRICES.matic,
    specs: {
      maxSpeed: 60,
      acceleration: SCOOTER_BASE_ACCEL,
      handling: 0.8,
      fuelCapacity: 5,
      cargoCapacity: 20,
      cargoWeight: 15,
      fuelEfficiency: 0.8,
      durability: 0.7,
    },
    condition: 100,
    fuel: 5,
    currentLocation: "gudang",
    unlocked: true,
    owned: true,
  },
  {
    id: "bebek-classic",
    name: "Motor Bebek Klasik",
    type: "bebek",
    price: VEHICLE_PRICES.bebek,
    specs: {
      maxSpeed: 55,
      acceleration: 0.7,
      handling: 0.9,
      fuelCapacity: 4,
      cargoCapacity: 25,
      cargoWeight: 20,
      fuelEfficiency: 0.9,
      durability: 0.75,
    },
    condition: 100,
    fuel: 4,
    currentLocation: "gudang",
    unlocked: true,
    owned: true,
  },
  {
    id: "kargo-up",
    name: "Motor Kargo UP",
    type: "kargo",
    price: VEHICLE_PRICES.kargo,
    specs: {
      maxSpeed: 70,
      acceleration: 0.5,
      handling: 0.6,
      fuelCapacity: 8,
      cargoCapacity: 60,
      cargoWeight: 50,
      fuelEfficiency: 0.6,
      durability: 0.8,
    },
    condition: 100,
    fuel: 8,
    currentLocation: "gudang",
    unlocked: false,
    owned: false,
  },
  {
    id: "pickup-doble-kabin",
    name: "Pickup Doble Kabin",
    type: "pickup",
    price: VEHICLE_PRICES.pickup,
    specs: {
      maxSpeed: 100,
      acceleration: 0.4,
      handling: 0.5,
      fuelCapacity: 80,
      cargoCapacity: 200,
      cargoWeight: 500,
      fuelEfficiency: 0.3,
      durability: 0.9,
    },
    condition: 100,
    fuel: 80,
    currentLocation: "gudang",
    unlocked: false,
    owned: false,
  },
  {
    id: "van-combi",
    name: "Van Combi",
    type: "van",
    price: VEHICLE_PRICES.van,
    specs: {
      maxSpeed: 90,
      acceleration: 0.45,
      handling: 0.55,
      fuelCapacity: 60,
      cargoCapacity: 250,
      cargoWeight: 400,
      fuelEfficiency: 0.35,
      durability: 0.85,
    },
    condition: 100,
    fuel: 60,
    currentLocation: "gudang",
    unlocked: false,
    owned: false,
  },
];

// ─── Game store ───────────────────────────────────────────────────

function withXP(player: Player, amount: number): Player {
  const { hadiah, ...kemajuan } = naikXP(player, amount);
  return {
    ...player,
    ...kemajuan,
    money: keSen(player.money + hadiah),
    totalEarnings: player.totalEarnings + hadiah,
    updatedAt: Date.now(),
  };
}

interface GameState {
  player: Player | null;
  vehicles: Vehicle[];
  activeVehicleId: string;
  activeManifest: Manifest | null;
  activeDelivery: Delivery | null;
  settings: GameSettings;
  worldMinutes: number;
  /** Date.now() kali terakhir jam solo bergerak; `null` sebelum permainan baharu berjalan. */
  jamAkhir: number | null;
  career: Career;
  missionNotice: { text: string } | null;
  advanceWorldClock: (seconds: number) => void;
  recordMissionEvents: (events: readonly MissionEvent[]) => void;
  /** Kiraan pendapatan hari ini; wang pemain dikreditkan berasingan oleh `addMoney`. */
  catatPendapatan: (jumlah: number) => void;
  /** Makan di gerai: tenaga lari lebih tahan sepanjang hari kerja berikutnya. */
  makan: (harga: number) => boolean;
  /** Solo sahaja: langkau malam ke waktu kerja seterusnya. */
  tidurKePagi: () => void;
  /** Solo sahaja: ambil cop kehadiran hari sebenar ini. Memulangkan upahnya, atau `null` jika sudah diambil. */
  ambilHadir: () => number | null;
  /** Tutup panggilan pelanggan yang dijawab dengan serahan ini. Memulangkan bonus, 0 jika lewat. */
  jawabPanggilan: (zoneId: string, manifest?: string) => number | null;
  /** Catat kunjungan ke alamat dan bayar tip pelanggan tetap. Memulangkan tip. */
  catatKunjungan: (zoneId: string) => number;
  /** Bab cerita di alamat itu selesai: mesej dibalas, atau kirimannya sampai. */
  tamatBab: (zoneId: string, hadiah?: number) => void;
  /** Satu barang acara sampai. Memulakan bilangan yang sudah sampai. */
  /** `musim`: musim barang yang dihantar. Barang musim lepas tidak mengisi acara musim ini. */
  catatAcara: (zoneId: string, musim?: Musim) => void;
  /** Tutup acara di Dataran selepas semua barang sampai; `false` jika belum layak. */
  tamatAcara: () => boolean;
  /** Hantaran yang dikira dalam acara hujung minggu; Pasar Malam mengira pesanan makanan sahaja. */
  catatMinggu: (bil: number, makanan?: boolean) => void;
  /** Kiraan bandar daripada pelayan: bayar setiap peringkat Gotong-royong yang baru dicapai. */
  kiraGotong: (id: string, jumlah: number, ubah: { dihantar?: number; lepas: boolean }) => void;
  rainModeOverride: GameSettings["rainMode"] | null;
  isNewGame: boolean;
  /** Bertambah apabila kemajuan mesti terus disimpan: kenderaan, gudang, makan atau tidur. */
  vehicleSaveRevision: number;

  // Player actions
  createNewGame: (name: string, look?: string) => void;
  updatePlayer: (updater: (p: Player) => Partial<Player>) => void;
  addMoney: (amount: number) => void;
  spendMoney: (amount: number, vehicle?: Vehicle) => boolean;
  drainActive: (metres: number) => boolean;
  refillActive: (partial?: boolean, maxSpend?: number) => boolean;
  chargeActive: (rate: number, dt: number) => number;
  swapBattery: () => { ok: true; cost: number } | { ok: false; reason: string };
  buyVehicle: (id: string) => ReturnType<typeof canSwitchVehicle>;
  switchVehicle: (id: string) => ReturnType<typeof canSwitchVehicle>;
  buyScooterUpgrade: (kind: ScooterUpgradeKind) => boolean;
  naikTarafAktif: (jenis: JenisNaik) => boolean;
  servisAktif: () => boolean;
  naikGudang: () => boolean;
  /** Beli bahagian yang belum dimiliki dan pakai gaya itu. */
  pakaiTopi: (gaya: GayaTopi) => boolean;
  /** Bayar bahagian yang belum dimiliki, kemudian pakai rupa itu. Lelaki kekal lelaki dan perempuan kekal perempuan. */
  pakaiRupa: (kod: string) => boolean;
  /** Simpan rupa yang sedang dipakai dalam almari. */
  simpanSet: (tempat: number) => void;
  addXP: (amount: number) => void;
  recordDeliveryOutcome: (args: { success: boolean; reputation: number; hasil?: number }) => void;

  // Vehicle
  selectVehicle: (vehicleId: string) => void;
  upgradeVehicle: (vehicleId: string) => void;

  // Manifest
  createManifest: (packetIds: string[]) => void;
  setManifest: (m: Manifest | null) => void;

  // Delivery
  setActiveDelivery: (d: Delivery | null) => void;

  // Settings
  updateSetting: <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => void;

  setRainMode: (mode: GameSettings["rainMode"]) => void;

  // Reset
  resetGame: () => void;
}

/** Beza kecil antara `performance.now()` dan `Date.now()` bukan jeda. */
const JEDA_MIN_MS = 1000;

export const useGameStateStore = create<GameState>((set, get) => ({
  player: null,
  ...newGameVehicles(),
  activeManifest: null,
  activeDelivery: null,
  settings: createSettings(),
  worldMinutes: START_MINUTES,
  career: careerForMinutes(START_MINUTES),
  missionNotice: null,
  jamAkhir: null,
  advanceWorldClock: (seconds) => {
    if (!useOnlineWorld.getState().active) {
      // Tempoh yang tidak dilalui jam (menu, telefon menegak, permainan ditutup) tidak dikira sebagai masa parsel.
      const kini = Date.now();
      const mula = kini - seconds * 1000;
      const { jamAkhir } = get();
      const { session } = useDeliveryStore.getState();
      if (jamAkhir !== null && mula - jamAkhir > JEDA_MIN_MS && session.manifest?.status === "open")
        useDeliveryStore.setState({ session: jedaMasa(session, jamAkhir, mula) });
      set({ jamAkhir: kini });
    }
    set((state) => {
      const absoluteMinutes = state.career.day * MINUTES_PER_DAY + state.worldMinutes + seconds;
      const worldMinutes = advanceTime(state.worldMinutes, seconds);
      if (Math.floor(absoluteMinutes / MINUTES_PER_DAY) === state.career.day) return { worldMinutes };
      return { worldMinutes, career: nextDay(state.career, absoluteMinutes), missionNotice: null };
    });
  },
  catatPendapatan: (jumlah) =>
    set(({ career }) => ({
      career: { ...career, earned: (career.earned ?? 0) + jumlah },
    })),
  makan: (harga) => {
    if (!get().spendMoney(harga)) return false;
    set(({ career, worldMinutes, vehicleSaveRevision }) => ({
      vehicleSaveRevision: vehicleSaveRevision + 1,
      // Lepas tengah malam, hari kerja berikutnya ialah hari ini.
      career: { ...career, kenyang: career.day + (worldMinutes >= START_MINUTES ? 1 : 0) },
    }));
    return true;
  },
  tidurKePagi: () => {
    get().advanceWorldClock((START_MINUTES - get().worldMinutes + MINUTES_PER_DAY) % MINUTES_PER_DAY);
    set((s) => ({ vehicleSaveRevision: s.vehicleSaveRevision + 1 }));
  },
  ambilHadir: () => {
    const { player, career } = get();
    const cop = player && copMenunggu(career.hadir, hariSebenar());
    if (!cop) return null;
    get().addMoney(cop.upah);
    set((s) => ({ career: { ...s.career, hadir: cop.hadir }, vehicleSaveRevision: s.vehicleSaveRevision + 1 }));
    return cop.upah;
  },
  jawabPanggilan: (zoneId, manifest) => {
    const { career, worldMinutes } = get();
    const p = career.panggilan;
    if (!p || p.selesai || p.zoneId !== zoneId || p.manifest !== manifest) return null;
    const bonus = worldMinutes <= p.hingga ? p.bonus : 0;
    if (bonus) {
      get().addMoney(bonus);
      get().catatPendapatan(bonus);
    }
    set((s) => ({ career: { ...s.career, panggilan: { ...p, selesai: true } } }));
    return bonus;
  },
  catatKunjungan: (zoneId) => {
    const k = kunjungan(get().career.langganan, zoneId);
    if (!k) return 0;
    if (k.tip) {
      get().addMoney(k.tip);
      get().catatPendapatan(k.tip);
    }
    const { cerita, langganan } = get().career;
    const mesej = babSeterusnya(zoneId, k.langganan, cerita) && !babSeterusnya(zoneId, langganan, cerita);
    set((s) => ({
      career: { ...s.career, langganan: k.langganan },
      ...((k.naik || mesej) && {
        missionNotice: {
          // Ganjaran misi daripada serahan yang sama masih dipaparkan: tambah, jangan gantikan.
          text: [
            s.missionNotice?.text,
            k.naik && `${namaPenerima(zoneId)}: ${k.naik.nama}. Tip ${formatRinggit(k.naik.tip)} setiap kunjungan`,
            mesej && `${namaPenerima(zoneId)} menghantar mesej kepada anda`,
          ]
            .filter(Boolean)
            .join(" · "),
        },
      }),
    }));
    return k.tip;
  },
  catatAcara: (zoneId, musim) => {
    const acara = acaraKini();
    if (musim && musim !== acara?.musim) return;
    const baharu = acara && catatSampai(kemajuanAcara(get().career, acara.musim), zoneId);
    if (!acara || !baharu) return;
    set((s) => ({
      career: { ...s.career, acara: baharu },
      vehicleSaveRevision: s.vehicleSaveRevision + 1,
      missionNotice: {
        text: [s.missionNotice?.text, `${namaPenerima(zoneId)}: “${acara.terima[zoneId]}”`].filter(Boolean).join(" · "),
      },
    }));
  },
  tamatAcara: () => {
    const acara = acaraKini();
    const { career, player } = get();
    const kini = acara && kemajuanAcara(career, acara.musim);
    if (!acara || !player || !kini || kini.tamat || kini.siap.length < JUMLAH_ACARA) return false;
    const { wang, topi } = acara.hadiah;
    get().addMoney(wang);
    get().catatPendapatan(wang);
    set((s) => ({
      career: {
        ...s.career,
        acara: { ...kini, tamat: true },
        kenangan: [...new Set([...(s.career.kenangan ?? []), kini.id])],
      },
      player: s.player && {
        ...s.player,
        topi: {
          gaya: s.player.topi?.gaya ?? KOD_ASAL,
          milik: [...new Set([...(s.player.topi?.milik ?? []), topi])],
        },
      },
      vehicleSaveRevision: s.vehicleSaveRevision + 1,
    }));
    return true;
  },
  catatMinggu: (bil, makanan = false) => {
    const kini = mingguAktif();
    if (!kini || bil < 1 || (kini.jenis === "pasar" && !makanan)) return;
    const lama = kemajuanMinggu(get().career, kini);
    if (mingguSelesai(lama, kini)) return;
    const { k, wang } = tambahMinggu(lama, kini, bil, () => crypto.randomUUID());
    if (wang) {
      get().addMoney(wang);
      get().catatPendapatan(wang);
    }
    const { tajuk, tahap } = ACARA_MINGGU[kini.jenis];
    const nota = mingguSelesai(k, kini) ? "Semua bonus diterima" : `${k.dibayar} daripada ${tahap.length} bonus`;
    set((s) => ({
      career: { ...s.career, minggu: k },
      ...(wang > 0 && {
        vehicleSaveRevision: s.vehicleSaveRevision + 1,
        missionNotice: {
          text: [s.missionNotice?.text, `${tajuk}: +${formatRinggit(wang)}. ${nota}`].filter(Boolean).join(" · "),
        },
      }),
    }));
  },
  kiraGotong: (id, jumlah, { dihantar, lepas }) => {
    const k = get().career.minggu;
    if (k?.id !== id) return;
    const dicapai = k.siap >= SYARAT_GOTONG ? Math.max(k.dibayar, peringkatDicapai(jumlah)) : k.dibayar;
    const wang = (dicapai - k.dibayar) * WANG_GOTONG;
    if (wang) {
      get().addMoney(wang);
      get().catatPendapatan(wang);
    }
    const ubah = wang > 0 || dihantar !== undefined || lepas;
    set((s) => ({
      career: {
        ...s.career,
        minggu: { ...k, dibayar: dicapai, ...(dihantar !== undefined && { dihantar }), ...(lepas && { tutup: true }) },
      },
      ...(ubah && { vehicleSaveRevision: s.vehicleSaveRevision + 1 }),
      ...(wang > 0 && {
        missionNotice: {
          text: [s.missionNotice?.text, `Gotong-royong: bandar capai ${jumlah} hantaran, +${formatRinggit(wang)}`]
            .filter(Boolean)
            .join(" · "),
        },
      }),
    }));
  },
  tamatBab: (zoneId, hadiah = 0) => {
    const { career } = get();
    const bab = babSeterusnya(zoneId, career.langganan, career.cerita);
    if (!bab) return;
    if (hadiah) {
      get().addMoney(hadiah);
      get().catatPendapatan(hadiah);
    }
    set((s) => ({
      career: { ...s.career, cerita: { ...s.career.cerita, [zoneId]: (s.career.cerita?.[zoneId] ?? 0) + 1 } },
      ...(bab.kiriman && {
        missionNotice: {
          text: [s.missionNotice?.text, `${namaPenerima(bab.kiriman.ke)}: “${bab.kiriman.terima}”`]
            .filter(Boolean)
            .join(" · "),
        },
      }),
    }));
  },
  recordMissionEvents: (events) =>
    set((state) => {
      if (!state.player) return state;
      const notices: string[] = [];
      let money = 0;
      let xp = 0;
      const career = progressCareer(state.career, events, state.player.successfulDeliveries, (mission) => {
        const next = events.reduce(advanceMission, mission);
        if (next !== mission && isMissionComplete(next)) {
          money += next.rewardMoney;
          xp += next.rewardXp;
          notices.push(
            `Misi selesai: ${missionLabels[next.kind]} +${formatRinggit(next.rewardMoney)} +${next.rewardXp} XP`,
          );
        }
        return next;
      });

      if (!notices.length) return { career };
      return {
        career,
        player: withXP(
          {
            ...state.player,
            money: keSen(state.player.money + money),
            totalEarnings: state.player.totalEarnings + money,
          },
          xp,
        ),
        missionNotice: { text: [state.missionNotice?.text, ...notices].filter(Boolean).join(" · ") },
      };
    }),
  rainModeOverride: null,
  isNewGame: true,
  vehicleSaveRevision: 0,

  createNewGame: (name, look) => {
    set((state) => ({
      player: { ...createPlayer(name), kerjaya: 1, ...(isLookCode(look) ? { look } : {}) },
      ...newGameVehicles(),
      activeManifest: null,
      activeDelivery: null,
      settings: { ...createSettings(), rainMode: state.settings.rainMode },
      worldMinutes: START_MINUTES,
      jamAkhir: null,
      // Cop pertama menunggu esok; hari ini tutorial didahulukan.
      career: { ...careerForMinutes(START_MINUTES), hadir: { hari: hariSebenar(), cop: 0 } },
      missionNotice: null,
      isNewGame: false,
    }));
    // Kurier baharu tidak mewarisi sesi penghantaran kurier lama: parsel,
    // pelanggan seterusnya dan pratonton serahan dibuang bersamanya.
    useDeliveryStore.getState().reset();
  },

  updatePlayer: (updater) => {
    set((state) => {
      if (!state.player) return state;
      const updates = updater(state.player);
      return { player: { ...state.player, ...updates, updatedAt: Date.now() } };
    });
  },

  addMoney: (amount: number) => {
    set((state) => {
      if (!state.player) return state;
      const earned = amount;
      return {
        player: {
          ...state.player,
          money: keSen(state.player.money + earned),
          totalEarnings: state.player.totalEarnings + earned,
          updatedAt: Date.now(),
        },
      };
    });
  },

  spendMoney: (amount, vehicle) => {
    let result = false;
    set((state) => {
      if (!state.player) return state;
      if (!Number.isFinite(amount) || amount < 0 || state.player.money < amount) return state;
      if (vehicle && !state.vehicles.some((v) => v.id === vehicle.id)) return state;
      result = true;
      return {
        ...(vehicle && {
          vehicles: state.vehicles.map((v) => (v.id === vehicle.id ? vehicle : v)),
          vehicleSaveRevision: state.vehicleSaveRevision + 1,
        }),
        player: {
          ...state.player,
          money: keSen(state.player.money - amount),
          updatedAt: Date.now(),
        },
      };
    });
    return result;
  },

  buyVehicle: (id) => {
    const { player, vehicles, vehicleSaveRevision } = get();
    if (!player) return { ok: false, reason: "Tiada pemain" };
    const purchase = buyVehicle(vehicles, player.money, id, player.level);
    if (!purchase.ok) return purchase;
    set({
      vehicles: purchase.vehicles,
      player: { ...player, money: keSen(purchase.money), updatedAt: Date.now() },
      vehicleSaveRevision: vehicleSaveRevision + 1,
    });
    return { ok: true };
  },

  switchVehicle: (id) => {
    const { player, vehicles, activeVehicleId } = get();
    if (!player) return { ok: false, reason: "Tiada pemain" };
    const { session } = useDeliveryStore.getState();
    const decision = canSwitchVehicle(vehicles, id, {
      atWarehouse: session.nearbyZone?.type === "pickup" || useTempat.getState().buka?.jenis === "penjual",
      cargo:
        inHand(session).length +
        session.cargo.filter((p) => p.status !== "delivered" && p.status !== "returned" && p.status !== "cancelled")
          .length,
      riding: !playerState.isOnFoot() || playerState.motorTransition() !== null,
    });
    if (!decision.ok || id === activeVehicleId) return decision;
    flushVehicleDistance();
    parkActiveAtWarehouse(id);
    set((state) => ({ activeVehicleId: id, vehicleSaveRevision: state.vehicleSaveRevision + 1 }));
    return decision;
  },

  drainActive: (metres) => {
    if (bilikTanpaHaus()) return false;
    const { vehicles, activeVehicleId } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    const model = modelOf(activeVehicleId);
    if (!vehicle || !model) return false;
    const fuel = consumeEnergy(model, vehicle.fuel, metres);
    const condition = hauskan(vehicle.condition, metres);
    if (fuel === vehicle.fuel && condition === vehicle.condition) return false;
    set((state) => ({ vehicles: state.vehicles.map((v) => (v === vehicle ? { ...v, fuel, condition } : v)) }));
    const low = (vehicle.specs.fuelCapacity * lowEnergyPercent(model.energy)) / 100;
    return vehicle.fuel >= low && fuel < low;
  },

  refillActive: (partial = false, maxSpend?: number) => {
    flushVehicleDistance();
    const { vehicles, activeVehicleId, player } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    const model = modelOf(activeVehicleId);
    if (!player || !vehicle || model?.energy !== "petrol" || !bolehBayarHaus()) return false;
    const capacity = vehicle.specs.fuelCapacity;
    if (vehicle.fuel >= capacity) return false;
    if (maxSpend !== undefined && (typeof maxSpend !== "number" || Number.isNaN(maxSpend) || maxSpend <= 0))
      return false;
    const cost = refillCost(model, vehicle.fuel, capacity);
    const sen = (amount: number) => Math.floor(amount * 100 + 1e-9) / 100;
    const budget = Math.min(cost, sen(player.money), maxSpend === undefined ? cost : sen(maxSpend));
    if (budget <= 0) return false;
    if (budget < cost && !partial) return false;
    const fuel = budget >= cost ? capacity : Math.min(capacity, vehicle.fuel + budget / PETROL_PRICE_PER_L);
    if (!get().spendMoney(budget, { ...vehicle, fuel })) return false;
    void bayarHaus("isi", vehicle, fuel / capacity);
    return true;
  },

  chargeActive: (rate, dt) => {
    const { vehicles, activeVehicleId, player } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    if (!player || !vehicle || modelOf(activeVehicleId)?.energy !== "elektrik" || !bolehBayarHaus()) return 0;
    const { fuel, cost } = chargeTick({
      fuel: vehicle.fuel,
      capacity: vehicle.specs.fuelCapacity,
      money: player.money,
      rate,
      dt,
    });
    if (cost > 0) {
      set({
        vehicles: vehicles.map((v) => (v === vehicle ? { ...v, fuel } : v)),
        player: { ...player, money: player.money - cost, updatedAt: Date.now() },
      });
      catatCas(vehicle);
    }
    return cost;
  },

  swapBattery: () => {
    const { vehicles, activeVehicleId, player } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    if (!player || !vehicle || modelOf(activeVehicleId)?.energy !== "elektrik")
      return { ok: false, reason: "Perlu kenderaan elektrik" };
    const capacity = vehicle.specs.fuelCapacity;
    if (vehicle.fuel >= capacity) return { ok: false, reason: "Bateri sudah penuh" };
    const cost = swapCost(vehicle.fuel, capacity);
    if (!bolehBayarHaus()) return { ok: false, reason: "Menyambung semula…" };
    if (!get().spendMoney(cost, { ...vehicle, fuel: capacity })) return { ok: false, reason: "Wang tidak cukup" };
    void bayarHaus("tukar", vehicle);
    return { ok: true, cost };
  },

  buyScooterUpgrade: (kind) => {
    const { vehicles, activeVehicleId } = get();
    const scooter = activeVehicleId === SCOOTER_ID && activeVehicleOf(vehicles, activeVehicleId);
    if (!scooter) return false;
    const upgrade = applyScooterUpgrade(scooter, kind);
    return upgrade.ok && get().spendMoney(upgrade.price, upgrade.vehicle);
  },

  naikTarafAktif: (jenis) => {
    const { player, vehicles, activeVehicleId } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    const naik = vehicle && naikTaraf(vehicle, jenis);
    return !!naik?.ok && !kunciCiri(player, "naikKenderaan") && get().spendMoney(naik.price, naik.vehicle);
  },

  servisAktif: () => {
    const { vehicles, activeVehicleId } = get();
    const vehicle = activeVehicleOf(vehicles, activeVehicleId);
    const kos = vehicle ? kosServis(vehicle) : 0;
    if (!vehicle || kos <= 0 || !bolehBayarHaus()) return false;
    if (!get().spendMoney(kos, { ...vehicle, condition: 100 })) return false;
    void bayarHaus("servis", vehicle);
    return true;
  },

  naikGudang: () => {
    const nombor = nomborTahap(get().player) + 1;
    const lepas = TAHAP_GUDANG[nombor];
    if (!lepas || kunciCiri(get().player, ciriGudang(nombor)) || !get().spendMoney(lepas.harga)) return false;
    set(({ player, vehicleSaveRevision }) =>
      player ? { player: { ...player, gudang: nombor }, vehicleSaveRevision: vehicleSaveRevision + 1 } : {},
    );
    return true;
  },

  pakaiTopi: (gaya) => {
    const { level, topi } = get().player ?? { level: 1 };
    if (kunciTopi(level, gaya) || kunciAcara(topi, gaya) || kunciPenyokong(topi, gaya) || kunciAkaun(topi, gaya))
      return false;
    const { harga, baharu } = kosTopi(topi, gaya);
    if (!get().spendMoney(harga)) return false;
    const kod = kodTopi(gaya);
    set(({ player, vehicleSaveRevision }) =>
      player
        ? {
            player: { ...player, topi: { gaya: kod, milik: [...(player.topi?.milik ?? []), ...baharu] } },
            vehicleSaveRevision: vehicleSaveRevision + 1,
          }
        : {},
    );
    ingatTopi(kod);
    return true;
  },

  pakaiRupa: (kod) => {
    const kini = courierLookOf(get().player?.look);
    const baharu = courierLookOf(kod);
    if (!isLookCode(kod) || kini.model !== baharu.model) return false;
    const { harga, milik } = kosRupa(get().player?.rupa, kini, baharu);
    if (!get().spendMoney(harga)) return false;
    set(({ player, vehicleSaveRevision }) =>
      player
        ? {
            player: { ...player, look: kod, rupa: { ...player.rupa, milik } },
            vehicleSaveRevision: vehicleSaveRevision + 1,
          }
        : {},
    );
    ingatRupa(kod);
    return true;
  },

  simpanSet: (tempat) =>
    set(({ player, vehicleSaveRevision }) => {
      if (!player || tempat < 0 || tempat >= BILANGAN_SET) return {};
      const lama = player.rupa?.set;
      const kod = lookCode(courierLookOf(player.look));
      const rupa = {
        ...player.rupa,
        // Set dipakai semula tanpa bayaran walaupun kurier belum pernah membeli apa-apa.
        milik: kosRupa(player.rupa, courierLookOf(kod), courierLookOf(kod)).milik,
        set: Array.from({ length: BILANGAN_SET }, (_, i) => (i === tempat ? kod : (lama?.[i] ?? null))),
      };
      return { player: { ...player, rupa }, vehicleSaveRevision: vehicleSaveRevision + 1 };
    }),

  recordDeliveryOutcome: ({ success, reputation, hasil = 0 }) => {
    set((state) => {
      if (!state.player) return state;
      const player = applyDeliveryOutcome(state.player, { success, reputation });
      return { player: hasil ? { ...player, hasilSerahan: (player.hasilSerahan ?? 0) + hasil } : player };
    });
  },

  addXP: (amount) => set((state) => (state.player ? { player: withXP(state.player, amount) } : state)),

  selectVehicle: (vehicleId: string) => {
    set((state) => {
      if (!state.player) return state;
      return {
        player: {
          ...state.player,
          currentVehicleId: vehicleId,
          updatedAt: Date.now(),
        },
      };
    });
  },

  upgradeVehicle: (vehicleId: string) => {
    set((state) => {
      if (!state.player) return state;
      return {
        vehicles: state.vehicles.map((v) => {
          if (v.id !== vehicleId) return v;
          return {
            ...v,
            specs: {
              ...v.specs,
              maxSpeed: Math.round(v.specs.maxSpeed * 1.1 * 10) / 10,
              acceleration: Math.round(Math.min(v.specs.acceleration * 1.1, 1) * 100) / 100,
              handling: Math.round(Math.min(v.specs.handling * 1.1, 1) * 100) / 100,
              durability: Math.min(v.specs.durability + 0.1, 1),
              fuelEfficiency: Math.round(Math.min(v.specs.fuelEfficiency * 1.05, 1) * 100) / 100,
            },
            condition: Math.min(v.condition + 20, 100),
          };
        }),
      };
    });
  },

  createManifest: (packetIds: string[]) => {
    set((state) => {
      if (!state.player) return state;
      const now = new Date();
      const date = now.toISOString().split("T")[0];
      return {
        ...state,
        activeManifest: {
          id: generateId(),
          date,
          packets: packetIds,
          totalPackets: packetIds.length,
          totalWeight: 0,
          totalVolume: 0,
          codTotal: 0,
          status: "open",
          createdAt: Date.now(),
          closedAt: null,
        },
      };
    });
  },

  setManifest: (m: Manifest | null) => {
    set({ activeManifest: m });
  },

  setActiveDelivery: (d: Delivery | null) => {
    set({ activeDelivery: d });
  },

  updateSetting: (key, value) => {
    set((state) => ({ settings: { ...state.settings, [key]: value } }));
    if (key === "soundEnabled" || key.endsWith("Volume")) rememberAudio(useGameStateStore.getState().settings);
    ingatPaparan(key, value);
  },

  setRainMode: (mode) => {
    set((state) => ({ settings: { ...state.settings, rainMode: mode }, rainModeOverride: mode }));
  },

  resetGame: () => {
    set({
      player: null,
      ...newGameVehicles(),
      activeManifest: null,
      activeDelivery: null,
      settings: createSettings(),
      worldMinutes: START_MINUTES,
      jamAkhir: null,
      career: careerForMinutes(START_MINUTES),
      missionNotice: null,
      rainModeOverride: null,
      isNewGame: true,
    });
  },
}));
