import { expect, it } from "vitest";
import { modelOf } from "./catalog";
import { CHARGE_STATIONS, chargeStationAt, energyStationFor } from "./charge-stations";

it("sempadan lot termasuk dalam stesen; sisi luar tidak termasuk", () => {
  const station = CHARGE_STATIONS[0];
  const { x, z } = station.position;
  expect(chargeStationAt({ x: x + station.halfX, z })).toBe(station);
  expect(chargeStationAt({ x: x + station.halfX + 0.01, z })).toBeUndefined();
});

it("e-moto menggunakan stesen tukar jika lebih dekat berbanding stesen cas", () => {
  expect(energyStationFor(modelOf("e-moto-pantas"), { x: 0, z: 0 })).toBe(CHARGE_STATIONS[2]);
});
