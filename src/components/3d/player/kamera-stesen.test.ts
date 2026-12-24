import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { PerspectiveCamera, Vector3 } from "three";
import { afterEach, expect, it } from "vitest";
import { PUNCA } from "./aksi-stesen";
import { kameraStesen } from "./kamera-stesen";
import { playerMutable as s } from "./state";

const saiz = { h: 1.15, d: 1.9 };
const asal = { pos: { ...s.pos }, motor: { ...s.motor }, onFoot: s.onFoot };
const susulan = () => {
  const kamera = new PerspectiveCamera(60, 16 / 9);
  kamera.position.set(s.pos.x, 2.3, s.pos.z - 4.7);
  return kamera;
};

afterEach(() => {
  useFuelStation.setState({ station: null });
  for (let i = 0; i < 12; i++) kameraStesen(susulan(), saiz, 0.1);
  s.pos.copy(asal.pos as Vector3);
  Object.assign(s.motor, asal.motor);
  s.onFoot = asal.onFoot;
});

it("pam dan kenderaan berada dalam bingkai semasa panel terbuka; susulan kembali selepas ditutup", () => {
  const { x, z } = FUEL_STATIONS[0].position;
  Object.assign(s.motor, { x, z, heading: 0 });
  s.pos.set(x, 0, z - 1);
  s.onFoot = true;
  let kamera = susulan();
  kameraStesen(kamera, saiz, 0.1);
  expect(kamera.fov).toBe(60);

  useFuelStation.setState({ station: FUEL_STATIONS[0] });
  for (let i = 0; i < 12; i++) {
    kamera = susulan();
    kameraStesen(kamera, saiz, 0.1);
  }
  kamera.updateMatrixWorld();
  const pam = PUNCA[0].punca.map((p) => p.pos.clone().project(kamera)).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
  for (const titik of [pam, new Vector3(x, 0.6, z).project(kamera)]) {
    expect(Math.abs(titik.x)).toBeLessThan(0.9);
    expect(Math.abs(titik.y)).toBeLessThan(0.9);
    expect(titik.z).toBeLessThan(1);
  }

  useFuelStation.setState({ station: null });
  for (let i = 0; i < 12; i++) kameraStesen(susulan(), saiz, 0.1);
  kamera = susulan();
  kameraStesen(kamera, saiz, 0.1);
  expect(kamera.position.toArray()).toEqual(susulan().position.toArray());
});
