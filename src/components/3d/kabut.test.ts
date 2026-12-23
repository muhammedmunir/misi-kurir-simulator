import { Fog, PerspectiveCamera, Scene, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { dalamKabut, pikselDilihat } from "./kabut";

const scene = new Scene();
scene.fog = new Fog("#fff", 56, 120);
const kamera = new PerspectiveCamera();
kamera.position.set(10, 4, 5);
kamera.lookAt(10, 4, 100);
kamera.updateMatrixWorld();

describe("dalamKabut", () => {
  it("menyembunyikan hanya apabila seluruh sfera melepasi kabut", () => {
    expect(dalamKabut(kamera, scene, new Vector3(10, 0, 160), 14)).toBe(true);
    expect(dalamKabut(kamera, scene, new Vector3(10, 0, 130), 14)).toBe(false);
  });

  it("mengikut kedalaman: benda jauh di tepi pandangan masih separuh kelihatan", () => {
    expect(dalamKabut(kamera, scene, new Vector3(150, 0, 90), 14)).toBe(false);
  });

  it("tidak menyembunyikan benda di belakang kamera atau tanpa kabut", () => {
    expect(dalamKabut(kamera, scene, new Vector3(10, 0, -300), 14)).toBe(false);
    expect(dalamKabut(kamera, new Scene(), new Vector3(10, 0, 900), 14)).toBe(false);
  });
});

it("tanda stesen hanya hilang di hujung bandar pada skrin telefon", () => {
  const pada = (jarak: number, tinggi: number) =>
    pikselDilihat(kamera, kamera.position.clone().add(new Vector3(0, 0, jarak)), 2.6, tinggi);
  kamera.fov = 60;
  expect(pada(120, 360)).toBeGreaterThan(5);
  expect(pada(200, 412)).toBeLessThan(5);
  expect(pada(300, 800)).toBeGreaterThan(5);
});
