/** Kenderaan yang mati di jalan: apa masalahnya, dan bantuan yang boleh dipanggil (Pelan 032 langkah 2 hingga 5). */
import { CAS_PERCUMA, WANG_CAS } from "@/bersama/haus";
import { diketepikan, kenderaanAsal } from "@/cabaran/asal";
import { playerMutable } from "@/components/3d/player/state";
import { restoreWorld } from "@/components/3d/player/world-state";
import { bayarHaus, bolehBayarHaus, hausDalamBilik } from "@/lib/haus-online";
import { useOnline } from "@/lib/online-client";
import { bilikTanpaHaus } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { BENGKEL, type Tempat, kenderaanDiBengkel, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS, chargeStationAt, energyStationFor } from "@/vehicles/charge-stations";
import { consumeEnergy } from "@/vehicles/energy";
import { stationWithin } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { create } from "zustand";
import {
  KEADAAN_TUMPANG,
  SERAHAN_SELAMAT,
  amaranBaharu,
  bolehTumpang,
  hantarPetrol,
  kosTunda,
  tahapKeadaan,
} from "./rosak";
import { tunjukTunda, useTunda } from "./tunda";

export type Masalah = "rosak" | "habis";

const kenderaanAktif = () => {
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  return { vehicle: activeVehicleOf(vehicles, activeVehicleId), model: modelOf(activeVehicleId) };
};

/** Kenderaan cabaran dipinjam, dan pelayan lama tidak menyimpan keadaan kenderaan. */
const dikecualikan = () => bilikTanpaHaus() || diketepikan() || kenderaanAsal();

/** Tiga serahan pertama memberi sekurang-kurangnya 75 XP; kiraan serahan solo tidak dibawa ke dalam bilik. */
const XP_SELAMAT = 75;
const serahan = (): number =>
  hausDalamBilik()
    ? (useOnline.getState().wallet?.xp ?? 0) >= XP_SELAMAT
      ? SERAHAN_SELAMAT
      : 0
    : (useGameStateStore.getState().player?.successfulDeliveries ?? 0);

export function masalahKenderaan(): Masalah | null {
  if (dikecualikan()) return null;
  const { vehicle, model } = kenderaanAktif();
  if (!vehicle || !model) return null;
  if (tahapKeadaan(vehicle.condition, serahan()) === "rosak") return "rosak";
  if (model.energy === "manusia") return null;
  return consumeEnergy(model, vehicle.fuel, playerMutable.vehicleMetres) <= 0 ? "habis" : null;
}

/** Kenderaan sudah berada di tempat masalahnya boleh diselesaikan. */
export function sudahSampai(masalah: Masalah): boolean {
  const { motor } = playerMutable;
  if (masalah === "rosak") return kenderaanDiBengkel(motor);
  return modelOf(useGameStateStore.getState().activeVehicleId)?.energy === "elektrik"
    ? !!chargeStationAt(motor)
    : !!stationWithin(motor);
}

/** Masalah yang memerlukan bantuan di sini; di stesen atau bengkel pemain menyelesaikannya sendiri. */
export function perluBantuan(): Masalah | null {
  const masalah = masalahKenderaan();
  return masalah && (masalah === "rosak" || !sudahSampai(masalah)) ? masalah : null;
}

const DI_SINI = { x: 0, z: 0 };
const BANTUAN: Tempat = { jenis: "bantuan", nama: "Bantuan jalan", position: DI_SINI, parking: DI_SINI, jejari: 0 };
/** Kenderaan rosak yang sudah di bengkel terus diuruskan di sana. */
export function bukaBantuan(): void {
  if (masalahKenderaan() === "rosak" && sudahSampai("rosak"))
    useTempat.setState((s) => ({ buka: BENGKEL, tuju: s.tuju === BENGKEL ? null : s.tuju }));
  else useTempat.setState({ buka: BANTUAN });
}

/** Bengkel, atau stesen terdekat yang sesuai dengan kenderaan. */
export function destinasiBantuan(masalah: Masalah): Tempat {
  if (masalah === "rosak") return BENGKEL;
  const stesen = energyStationFor(modelOf(useGameStateStore.getState().activeVehicleId), playerMutable.motor);
  if (!stesen) return BENGKEL;
  const { name, position } = stesen;
  return { jenis: "stesen", nama: name, position, parking: position, jejari: 7 };
}

export function jarakBantuan(masalah: Masalah): number {
  const { position } = destinasiBantuan(masalah);
  return Math.hypot(position.x - playerMutable.motor.x, position.z - playerMutable.motor.z);
}

const beritahu = (mesej: string) => useDeliveryStore.getState().notify(mesej, Date.now());

/** Ayat tambahan apabila keadaan baru melintasi had amaran; kosong jika belum perlu. */
export function amaranKeadaan(dari: number, ke: number): string {
  const had = amaranBaharu(dari, ke);
  if (had === null) return "";
  return had === 15 ? "Hampir rosak. Servis di bengkel Raju sekarang." : "Perlu servis di bengkel Raju.";
}

/** Dipanggil selepas jarak dikira: haus dan tenaga yang baru melintasi had diberitahu sekali sahaja. */
export function beritahuHaus(dari: { condition: number; fuel: number }): boolean {
  const { vehicle, model } = kenderaanAktif();
  if (!vehicle || !model) return false;
  if (model.energy !== "manusia" && dari.fuel > 0 && vehicle.fuel <= 0) {
    beritahu(
      model.energy === "petrol"
        ? "Minyak habis. Berhenti dan turun untuk minta bantuan."
        : "Bateri habis. Berhenti dan turun untuk minta bantuan.",
    );
    return true;
  }
  const amaran = amaranKeadaan(dari.condition, vehicle.condition);
  if (amaran) beritahu(`Keadaan ${model.name} ${Math.round(vehicle.condition)}%. ${amaran}`);
  return amaran !== "";
}

/** Tirai pendek sementara Raju bekerja. */
export const useRaju = create<{ tirai: { tajuk: string; anak: string } | null }>(() => ({ tirai: null }));
const TIRAI_MS = 1800;

/** Jam berjalan, tetapi tidak melepasi pukul 9 malam: pemain yang ditunda tidak dihukum kerana lewat. */
function masaBerlalu(minit: number) {
  // Jam bilik dikongsi oleh semua pemain.
  if (hausDalamBilik()) return;
  const { worldMinutes, advanceWorldClock } = useGameStateStore.getState();
  const MALAM = 21 * 60;
  const had = worldMinutes < MALAM ? MALAM - 2 - worldMinutes : minit;
  if (had > 0) advanceWorldClock(Math.min(minit, had));
}

function tirai(tajuk: string, anak: string, selesai?: () => void) {
  useRaju.setState({ tirai: { tajuk, anak } });
  window.setTimeout(() => {
    useRaju.setState({ tirai: null });
    selesai?.();
  }, TIRAI_MS);
}

const bayaran = (kos: number) => (kos > 0 ? `Dibayar ${formatRinggit(kos)}` : "Percuma kali ini");

export const kosPanggil = (): number => {
  const { model } = kenderaanAktif();
  return model ? kosTunda(model.kind, useGameStateStore.getState().player?.money ?? 0) : 0;
};

/** Raju menunda kenderaan, kurier dan parselnya ke bengkel, atau ke stesen cas bagi bateri yang habis. */
export function panggilRaju(masalah: Masalah): boolean {
  const { vehicle, model } = kenderaanAktif();
  if (!vehicle || !model || useRaju.getState().tirai || useTunda.getState().jalur || !bolehBayarHaus()) return false;
  const kos = kosPanggil();
  const ke = destinasiBantuan(masalah);
  const baki = (useGameStateStore.getState().player?.money ?? 0) - kos;
  const fuel =
    ke.jenis === "stesen" && baki < WANG_CAS
      ? Math.max(vehicle.fuel, vehicle.specs.fuelCapacity * CAS_PERCUMA)
      : vehicle.fuel;
  const tajuk = `Raju menunda ${model.name}`;
  const anak = `Ke ${ke.nama}. ${bayaran(kos)}.`;
  // Kedudukan dan simpanan sudah di destinasi semasa adegan dimainkan, jadi keluar di tengahnya tidak merugikan.
  const bertolak = () => {
    const { x, z } = playerMutable.motor;
    keDestinasi(ke);
    const sampai = (kepala: string, bawah: string) => {
      // Panel dan kameranya sudah sedia di bawah tirai.
      bukaDestinasi(ke);
      tirai(kepala, bawah);
    };
    if (!tunjukTunda({ x, z }, ke.parking, { tajuk, anak }, () => sampai(ke.nama, `${bayaran(kos)}.`)))
      sampai(tajuk, anak);
  };
  if (hausDalamBilik()) {
    // Pelayan memindahkan pemain dahulu; jika tidak, kedudukan baharu dianggap mustahil dan ditolak.
    useRaju.setState({ tirai: { tajuk, anak } });
    // Jarak terakhir mungkin belum ditolak daripada tangki, sedangkan pelayan hanya menunda bateri yang kosong.
    void bayarHaus("tunda", masalah === "habis" ? { ...vehicle, fuel: 0 } : vehicle).then((ok) => {
      useRaju.setState({ tirai: null });
      if (!ok) return beritahu("Raju tidak dapat dihubungi. Cuba lagi.");
      bertolak();
    });
    return true;
  }
  if (!useGameStateStore.getState().spendMoney(kos, { ...vehicle, fuel })) return false;
  masaBerlalu(15);
  bertolak();
  return true;
}

function keDestinasi(ke: Tempat): void {
  const { x, z } = ke.parking;
  const motor = { x, z, heading: ke.jenis === "stesen" ? 0 : Math.PI / 2 };
  restoreWorld({ pos: ke.jenis === "stesen" ? { x, z: z - 1 } : ke.position, onFoot: true, motor }, true);
  useTempat.setState((s) => ({ tuju: s.tuju === ke || s.tuju?.jenis === "stesen" ? null : s.tuju }));
}

function bukaDestinasi(ke: Tempat): void {
  if (ke.jenis === "bengkel") useTempat.setState({ buka: BENGKEL });
  else {
    const station = CHARGE_STATIONS.find((s) => s.name === ke.nama);
    if (station) useCharging.setState({ station, charging: false, spent: false });
  }
}

export const petrolDihantar = () => {
  const { vehicle } = kenderaanAktif();
  return vehicle ? hantarPetrol(vehicle, useGameStateStore.getState().player?.money ?? 0) : null;
};

/** Raju membawa petrol ke tempat kenderaan berhenti. */
export function mintaPetrol(): boolean {
  const { vehicle } = kenderaanAktif();
  const hantaran = petrolDihantar();
  if (!vehicle || !hantaran || useRaju.getState().tirai || !bolehBayarHaus()) return false;
  playerMutable.vehicleMetres = 0;
  const { spendMoney } = useGameStateStore.getState();
  if (!spendMoney(hantaran.kos, { ...vehicle, fuel: vehicle.fuel + hantaran.liter })) return false;
  void bayarHaus("petrol", { ...vehicle, fuel: 0 });
  masaBerlalu(10);
  useTempat.setState((s) => ({ buka: null, tuju: s.tuju?.jenis === "stesen" ? null : s.tuju }));
  tirai("Raju datang membawa petrol", `${hantaran.liter.toFixed(1)} liter diisi. ${bayaran(hantaran.kos)}.`);
  return true;
}

/** Tanpa wang untuk servis, Raju membaiki secukupnya supaya kurier boleh bekerja semula. */
export const bolehBaikiPercuma = (): boolean => {
  const { vehicle } = kenderaanAktif();
  return !!vehicle && bolehTumpang(vehicle, useGameStateStore.getState().player?.money ?? 0);
};
export function baikiPercuma(): boolean {
  const { vehicle } = kenderaanAktif();
  if (!vehicle || !bolehBaikiPercuma() || !bolehBayarHaus()) return false;
  if (!useGameStateStore.getState().spendMoney(0, { ...vehicle, condition: KEADAAN_TUMPANG })) return false;
  void bayarHaus("tampal", vehicle);
  return true;
}
