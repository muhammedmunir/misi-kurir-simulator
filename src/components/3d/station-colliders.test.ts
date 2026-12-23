import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { expect, it } from "vitest";
import { vehicleCamera } from "./camera-collision";
import { kabinetTukar, stationColliders } from "./station-colliders";
import { resolveCircle } from "./world-collision";

const lot = CHARGE_STATIONS.find((s) => s.kind === "tukar")?.position ?? { x: 0, z: 0 };

it("kabinet tukar bateri pejal, tetapi petak di hadapannya lapang", () => {
  const p = resolveCircle({ x: lot.x + 1, z: lot.z + 2.8 }, 0.3, stationColliders());
  expect(Math.abs(p.z - lot.z - 2.8)).toBeGreaterThan(0.6);
  expect(resolveCircle({ x: lot.x, z: lot.z }, 0.9, stationColliders())).toMatchObject({ x: lot.x, z: lot.z });
});

it("kamera tidak berada di belakang kabinet apabila kurier menghadap jalan", () => {
  const mata = { x: lot.x, y: 1, z: lot.z + 1 };
  const [k] = kabinetTukar();
  const at = { x: (k.minX + k.maxX) / 2, z: (k.minZ + k.maxZ) / 2, heading: 0 };
  const size = { w: k.maxX - k.minX, h: k.maxY, d: k.maxZ - k.minZ };
  const cam = vehicleCamera(mata, { x: lot.x, y: 2.3, z: lot.z + 5.7 }, at, size, 1.2);
  expect(cam.z).toBeLessThan(k.minZ - 0.5);
});
