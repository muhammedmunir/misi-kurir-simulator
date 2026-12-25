/** Kenderaan pameran rupa ringan: satu jejaring pegun bagi setiap model katalog. */
import { type VehicleModel, modelOf } from "@/vehicles/catalog";
import { BufferGeometry, Mesh, MeshStandardMaterial } from "three";
import { CAT_MOTOR } from "./ScooterGLB";
import { buildBicycle } from "./bicycle-geometry";
import { bicycleSetFor } from "./bicycle-motion";
import { trafficModel } from "./car-geometry";
import { vehicleFinish } from "./finishes";
import { playerCarFit } from "./player-car-fit";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { buildScooter } from "./scooter-geometry";
import { merge } from "./vehicle-parts";

function geometri(id: string, kind: VehicleModel["kind"] | undefined): BufferGeometry {
  if (kind === "basikal") {
    const set = bicycleSetFor(false);
    const b = buildBicycle(set);
    return merge([
      b.frame,
      b.fork.translate(0, 0, set.front),
      b.pedals.translate(0, set.crank.y, set.crank.z),
      b.wheel.clone().translate(0, set.radius, set.front),
      b.wheel.translate(0, set.radius, set.rear),
    ]);
  }
  if (kind === "motor") {
    const m = buildScooter(CAT_MOTOR[id] ?? "#17816d", modelOf(id)?.energy === "petrol", 0, false, id);
    return merge([m.chassis, m.steering.translate(0, 0, RIDER_STEER_PIVOT_Z)]);
  }
  const k = trafficModel(playerCarFit(id).model, 1);
  k.material.dispose();
  // Atribut gerakan hanya untuk trafik berkelompok.
  k.geometry.deleteAttribute("motion");
  k.geometry.deleteAttribute("axle");
  return k.geometry;
}

export function buatPameranRingan() {
  const bahan = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.08 });
  bahan.onBeforeCompile = vehicleFinish;
  const mesh = new Mesh(new BufferGeometry(), bahan);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    tukar(id: string) {
      mesh.geometry.dispose();
      mesh.geometry = geometri(id, modelOf(id)?.kind);
    },
    buang() {
      mesh.geometry.dispose();
      bahan.dispose();
    },
  };
}
