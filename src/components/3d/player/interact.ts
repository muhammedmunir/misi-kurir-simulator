import { bukaBantuan, masalahKenderaan, perluBantuan, sudahSampai } from "@/bengkel/bantuan";
import { diketepikan, kenderaanAsal } from "@/cabaran/asal";
import { inHand, takeableFromMotor } from "@/delivery/carry";
import { bukaFoto } from "@/foto/mod-foto";
import { interactBlocksMotorSwap } from "@/lib/delivery-system";
import { type ButtonInfo, getActionButton, getInteractButtonInfo, labelNaik } from "@/lib/interact-button";
import { useOnlineWorld } from "@/lib/online-world";
import { isProfileOpen } from "@/lib/profile-panel";
import { labelTempat, tempatDi, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf, namaKenderaan } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { chargeStationAt } from "@/vehicles/charge-stations";
import { pumpFor, stationWithin, useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { sebut } from "@/vehicles/sebutan";
import { useMuat } from "@/warehouse/muat-gudang";
import { pulangan, pulanganKini } from "@/warehouse/pulangan";
import { useCharacterSet } from "../character-style";
/**
 * Interaksi satu butang (Pelan 039).
 *
 * Satu tekanan (kekunci E atau butang sentuh) membuat satu keputusan: serahan
 * dahulu; jika keputusan itu tidak menelan tekanan, barulah naik/turun motor.
 * Modul ini juga membaca label butang untuk HUD dan konteks kenderaan semasa.
 */
import { dekatKenderaan } from "./dekat-kenderaan";
import { muatan, mulaMuatan } from "./muatan";
import { serahDiMeja } from "./serah-meja";
import { playerMutable } from "./state";
import { lepasTolak } from "./tolak";
import { toggleMotor } from "./transition";
import { flushVehicleDistance } from "./vehicle";

/** Konteks kenderaan untuk butang tindakan (sama keutamaan dengan performInteract). */
const vehicleLabel = () => namaKenderaan(useGameStateStore.getState().activeVehicleId);

/** Interaksi dilumpuhkan: peralihan, panel, stesen minyak, atau sesi terbuka. */
export function interactPaused(): boolean {
  const { session, handoverPreview } = useDeliveryStore.getState();
  return !!(
    playerMutable.transition ||
    playerMutable.jatuh ||
    muatan.aktif ||
    isProfileOpen() ||
    useFuelStation.getState().station ||
    useCharging.getState().station ||
    useTempat.getState().buka ||
    handoverPreview ||
    session.panelOpen ||
    session.handover ||
    session.summary
  );
}

/** Pam yang boleh digunakan pemain yang sedang berjalan kaki, jika ada. */
function availablePump() {
  if (!playerMutable.onFoot) return undefined;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  const model = modelOf(activeVehicleId);
  if (!vehicle || !model) return undefined;
  return pumpFor(playerMutable.pos, {
    full: vehicle.fuel >= vehicle.specs.fuelCapacity,
    human: model.energy === "manusia",
    electric: model.energy === "elektrik",
  });
}

function availableCharger() {
  if (!playerMutable.onFoot || !dekatKenderaan()) return undefined;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  if (modelOf(activeVehicleId)?.energy !== "elektrik" || !vehicle || vehicle.fuel >= vehicle.specs.fuelCapacity)
    return undefined;
  const station = chargeStationAt(playerMutable.motor);
  return station === useCharging.getState().ditolak ? undefined : station;
}

const tempatDiSini = () =>
  playerMutable.onFoot ? tempatDi(playerMutable.pos, useOnlineWorld.getState().active) : undefined;

/** Kenderaan tidak boleh dipandu selagi pekerja gudang masih memasukkan barang. */
const tungguPekerja = () => useMuat.getState().memuat && playerMutable.onFoot && dekatKenderaan();

const minitDunia = () => useGameStateStore.getState().worldMinutes;

/** Kenderaan yang mati tidak dinaiki: butang naik menjadi bantuan, atau terus bengkel jika sudah di sana. */
function labelBantuan(): string | null {
  const masalah = perluBantuan();
  if (!masalah) return null;
  return masalah === "rosak" && sudahSampai(masalah) ? "BUKA BENGKEL" : "MINTA BANTUAN";
}

/** Semasa mendorong, satu butang sahaja: selesaikan masalah di tempatnya, atau lepaskan kenderaan. */
function labelTolak(): string {
  const masalah = masalahKenderaan();
  if (masalah === "rosak" && sudahSampai(masalah)) return "BUKA BENGKEL";
  const cas = availableCharger();
  if (cas) return cas.kind === "cas" ? "CAS BATERI" : "TUKAR BATERI";
  return stationWithin(playerMutable.motor) ? "LETAK DI SINI" : `LEPASKAN ${sebut(vehicleLabel()).toUpperCase()}`;
}
function tamatTolak(): void {
  const label = labelTolak();
  lepasTolak();
  const cas = availableCharger();
  if (label === "BUKA BENGKEL") bukaBantuan();
  else if (cas) useCharging.setState({ station: cas, charging: false, spent: false });
  else if (label === "LETAK DI SINI")
    useDeliveryStore.getState().notify("Berjalan ke pam untuk mengisi minyak", Date.now());
}

/** Keadaan butang tindakan untuk HUD: label dan sama ada butang boleh ditekan. */
export function readActionButton(): ButtonInfo {
  if (interactPaused()) return { label: "Tunggu...", enabled: false };
  if (tungguPekerja())
    return { label: useMuat.getState().punggah ? "Pekerja memunggah" : "Pekerja memuat", enabled: false };
  if (playerMutable.tolak) return { label: labelTolak(), enabled: playerMutable.tolak.masuk === 1 };
  // Berhenti di alamat cabaran pendek menyerahkan parsel sendiri; turun dari motor hanya membuang masa.
  if (diketepikan() && !playerMutable.onFoot) return { label: "Lumba", enabled: false };
  if (kenderaanAsal())
    return getActionButton(
      { label: "Lumba", enabled: false },
      {
        onFoot: playerMutable.onFoot,
        nearMotor: playerMutable.onFoot && dekatKenderaan(),
        vehicle: vehicleLabel(),
        speed: playerMutable.motor.speed,
      },
    );
  const session = useDeliveryStore.getState().session;
  const tempat = tempatDiSini();
  const pulang = pulanganKini();
  const butang = getActionButton(
    getInteractButtonInfo(
      session,
      Date.now(),
      {
        onFoot: playerMutable.onFoot,
        vehicle: vehicleLabel(),
        dock: playerMutable.motor,
        belumAngkut: pulang.baki.length,
        tawarAngkat: pulang.tawar,
      },
      minitDunia(),
    ),
    {
      onFoot: playerMutable.onFoot,
      nearMotor: playerMutable.onFoot && dekatKenderaan(),
      atTempat: tempat && labelTempat(tempat.jenis),
      atPump: !useOnlineWorld.getState().active && !!availablePump(),
      atCharger: useOnlineWorld.getState().active ? undefined : availableCharger()?.kind,
      vehicle: vehicleLabel(),
      speed: playerMutable.motor.speed,
      carrying: inHand(session).length > 0,
      ambilPulangan: pulang.ambil.length > 0,
      canTake: takeableFromMotor(session, playerMutable.motor, minitDunia()) !== null,
    },
  );
  return butang.label === labelNaik(vehicleLabel()) ? { ...butang, label: labelBantuan() ?? butang.label } : butang;
}

/**
 * One interaction (E key or touch action button): delivery first; if the
 * delivery result does not consume the press, mount/dismount the motor.
 */
export function performInteract(): void {
  if (interactPaused() || tungguPekerja()) return;
  if (playerMutable.tolak) {
    if (playerMutable.tolak.masuk === 1) tamatTolak();
    return;
  }
  if (kenderaanAsal()) {
    if (!diketepikan() || playerMutable.onFoot) toggleMotor();
    return;
  }
  const now = Date.now();
  // Tanpa barang di tangan tiada serahan di pintu ini, jadi tempat itu terus dibuka.
  const tempat = tempatDiSini();
  if (tempat && !dekatKenderaan() && inHand(useDeliveryStore.getState().session).length === 0) {
    flushVehicleDistance();
    if (tempat.jenis === "foto") {
      useTempat.setState((s) => ({ tuju: s.tuju === tempat ? null : s.tuju }));
      bukaFoto();
      return;
    }
    useTempat.setState((s) => ({ buka: tempat, tuju: s.tuju?.jenis === tempat.jenis ? null : s.tuju }));
    return;
  }
  const pulang = pulanganKini();
  const { nearbyZone, carry } = useDeliveryStore.getState().session;
  const { result } = useDeliveryStore.getState().interact(now, {
    onFoot: playerMutable.onFoot,
    vehicle: vehicleLabel(),
    dock: playerMutable.motor,
    belumAngkut: pulang.baki.length,
  });
  if (result?.action === "return_packets") serahDiMeja(pulang.perlu, carry ?? []);
  else if (nearbyZone?.type === "pickup" && pulang.baki.length > 0) pulangan.tawar = "ya";
  if (interactBlocksMotorSwap(result?.action ?? null)) return;
  const store = useDeliveryStore.getState();
  if (playerMutable.onFoot && dekatKenderaan()) {
    // Di gudang: semua parsel pulangan diangkat sekali jalan.
    const { ambil, perlu } = pulanganKini();
    if (ambil.length > 0) {
      store.angkatPulangan(ambil, now);
      if (!mulaMuatan("keluar", inHand(useDeliveryStore.getState().session).length))
        playerMutable.miniPickupStarted = performance.now();
      return;
    }
    // Di sebelah motor: letak barang dahulu, kemudian ambil parsel, barulah naik.
    if (inHand(store.session).length > 0) {
      // Menyimpannya semula bermaksud kurier belum mahu memulangkannya; kenderaan boleh dinaiki.
      if (perlu.length > 0) pulangan.tawar = "tidak";
      mulaMuatan("masuk", inHand(store.session).length);
      store.stowCarry(now);
      return;
    }
    if (takeableFromMotor(store.session, playerMutable.motor, minitDunia())) {
      store.takeFromMotor({ x: playerMutable.motor.x, z: playerMutable.motor.z }, now);
      const taken = inHand(useDeliveryStore.getState().session).length;
      if (!mulaMuatan("keluar", taken) && ["mini", "realistik"].includes(useCharacterSet.getState().id))
        playerMutable.miniPickupStarted = performance.now();
      return;
    }
  }
  if (useOnlineWorld.getState().active) {
    toggleMotor();
    return;
  }
  const charger = availableCharger();
  if (charger) {
    flushVehicleDistance();
    useCharging.setState({ station: charger, charging: false, spent: false });
    return;
  }
  const station = availablePump();
  if (station) {
    flushVehicleDistance();
    useFuelStation.setState({ station });
    return;
  }
  if (playerMutable.onFoot && dekatKenderaan() && labelBantuan()) {
    bukaBantuan();
    return;
  }
  toggleMotor();
}
