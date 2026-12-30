import type { Vehicle } from "@/types/game";
import { SCOOTER_ID, STARTER_VEHICLE_ID, VEHICLE_CATALOG, type VehicleModel, modelOf } from "./catalog";

function recordFor(model: VehicleModel, owned: boolean): Vehicle {
  return {
    id: model.id,
    name: model.name,
    price: model.price,
    type:
      model.kind === "basikal"
        ? "basikal"
        : model.kind === "kereta"
          ? "kereta"
          : model.kind === "van" || model.kind === "lori"
            ? model.kind
            : model.energy === "petrol"
              ? "bebek"
              : "matic",
    specs: {
      maxSpeed: model.topSpeed * 3.6,
      acceleration: model.accel,
      handling: 0.8,
      fuelCapacity: model.capacity,
      cargoCapacity: model.cargo.maxVolume,
      cargoWeight: model.cargo.maxWeight,
      fuelEfficiency: model.perKm,
      durability: 0.7,
    },
    condition: 100,
    fuel: model.capacity,
    currentLocation: "gudang",
    unlocked: true,
    owned,
  };
}

/** Kenderaan pinjaman untuk cabaran pendek: baharu, tangki penuh, dan tidak pernah disimpan. */
export const rekodPinjaman = (id: string): Vehicle => recordFor(modelOf(id) as VehicleModel, true);

export function newGameVehicles() {
  return {
    vehicles: VEHICLE_CATALOG.map((model) => recordFor(model, model.id === STARTER_VEHICLE_ID)),
    activeVehicleId: STARTER_VEHICLE_ID,
  };
}

export function activeVehicleOf(vehicles: readonly Vehicle[], id: string | undefined) {
  return vehicles.find((vehicle) => vehicle.id === id && vehicle.owned);
}

export function migrateVehicles(savedVehicles: readonly Vehicle[], activeVehicleId?: string) {
  // Skema v1 menerima tatasusunan tanpa mengesahkan bentuk setiap entri.
  const previous = savedVehicles.filter((v) => v && typeof v.id === "string");
  const vehicles = VEHICLE_CATALOG.map((model) => {
    const saved = activeVehicleOf(previous, model.id);
    // Permainan lama pernah menjana UUID untuk id skuter, tetapi skuter itu tetap satu-satunya matic.
    const legacyScooter =
      model.id === SCOOTER_ID && !previous.some((v) => v.id === SCOOTER_ID)
        ? previous.find((v) => v.type === "matic" && v.owned && !modelOf(v.id))
        : undefined;
    // Nama diambil daripada katalog: simpanan mungkin ditulis dalam bahasa lain.
    if (saved) return { ...saved, name: model.name };
    if (legacyScooter) return { ...legacyScooter, id: model.id, name: model.name };
    return recordFor(model, model.id === STARTER_VEHICLE_ID);
  });
  const requested = previous.find((v) => v.id === activeVehicleId && v.owned);
  const requestedId = requested?.type === "matic" && !modelOf(requested.id) ? SCOOTER_ID : activeVehicleId;
  return {
    vehicles,
    activeVehicleId:
      activeVehicleOf(vehicles, requestedId)?.id ?? activeVehicleOf(vehicles, SCOOTER_ID)?.id ?? STARTER_VEHICLE_ID,
  };
}

/** Tandakan kenderaan yang dimiliki melalui akaun. Kenderaan yang sudah dimiliki kekal dengan minyak dan naik tarafnya. */
export function tambahMilik(vehicles: readonly Vehicle[], ids: readonly string[]): Vehicle[] {
  const baharu = VEHICLE_CATALOG.filter((m) => ids.includes(m.id) && !activeVehicleOf(vehicles, m.id));
  return [...vehicles.filter((v) => !baharu.some((m) => m.id === v.id)), ...baharu.map((m) => recordFor(m, true))];
}

type Decision = { ok: true } | { ok: false; reason: string };

export function buyVehicle(
  vehicles: readonly Vehicle[],
  money: number,
  id: string,
  level = 1,
): { ok: true; vehicles: Vehicle[]; money: number } | Extract<Decision, { ok: false }> {
  const model = modelOf(id);
  if (!model) return { ok: false, reason: "Model tidak wujud" };
  if (activeVehicleOf(vehicles, id)) return { ok: false, reason: "Sudah dimiliki" };
  if (model.minLevel !== undefined && level < model.minLevel)
    return { ok: false, reason: `Perlu Lv.${model.minLevel}` };
  if (!Number.isFinite(money) || money < model.price) return { ok: false, reason: "Wang tidak cukup" };
  return {
    ok: true,
    vehicles: [...vehicles.filter((v) => v.id !== id), recordFor(model, true)],
    money: money - model.price,
  };
}

export function canSwitchVehicle(
  vehicles: readonly Vehicle[],
  id: string,
  { atWarehouse, cargo, riding = false }: { atWarehouse: boolean; cargo: number; riding?: boolean },
): Decision {
  if (!modelOf(id) || !activeVehicleOf(vehicles, id)) return { ok: false, reason: "Kenderaan belum dimiliki" };
  if (!atWarehouse) return { ok: false, reason: "Tukar kenderaan di gudang" };
  if (riding) return { ok: false, reason: "Turun dari kenderaan dahulu" };
  if (cargo > 0) return { ok: false, reason: "Kosongkan muatan dan tangan dahulu" };
  return { ok: true };
}
