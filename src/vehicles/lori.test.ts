import { describe, expect, it } from "vitest";
import { isCarLike, modelOf } from "./catalog";
import { buyVehicle, migrateVehicles, newGameVehicles } from "./garage";

const id = "lori-kargo";

describe("Lori kargo", () => {
  it("menyemak syarat tahap sebelum wang", () => {
    const { vehicles } = newGameVehicles();
    expect(buyVehicle(vehicles, 0, id, 19)).toEqual({ ok: false, reason: "Perlu Lv.20" });
    expect(buyVehicle(vehicles, 0, id, 20)).toEqual({ ok: false, reason: "Wang tidak cukup" });
  });

  it("merekod lori yang dibeli dan menambah lori belum dimiliki kepada simpanan lama", () => {
    const { vehicles, activeVehicleId } = newGameVehicles();
    const migrated = migrateVehicles(
      vehicles.filter((v) => v.id !== id),
      activeVehicleId,
    );
    expect(migrated.activeVehicleId).toBe(activeVehicleId);
    expect(migrated.vehicles.find((v) => v.id === id)).toMatchObject({ type: "lori", owned: false });
    const purchase = buyVehicle(migrated.vehicles, (modelOf(id)?.price ?? 0) + 50, id, 20);
    expect(purchase).toMatchObject({
      ok: true,
      money: 50,
      vehicles: expect.arrayContaining([expect.objectContaining({ id, type: "lori", owned: true })]),
    });
    expect(isCarLike(modelOf(id)?.kind)).toBe(true);
  });
});
