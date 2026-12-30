import { TEMPAT_PENTAS, lupakanAsal, usePentas } from "@/store/pentas";
import { PerspectiveCamera, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { cameraObstacles, containing } from "./camera-collision";
import { arahTerbang, campurPentas, kameraPentas } from "./kamera-pentas";

vi.mock("./rupa", async (asal) => ({ ...(await asal<typeof import("./rupa")>()), RUPA_BAHARU: true }));

it("pembukaan permainan baharu tidak menembusi mana-mana bangunan", () => {
  const { x, z } = TEMPAT_PENTAS.pos;
  const akhir = { sudut: Math.PI, jejari: 4.7, tinggi: 2.3 };
  const pusing = arahTerbang({ x, y: 1, z }, akhir);
  const kotak = cameraObstacles();
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const a = akhir.sudut + pusing * (1 - t);
    const r = 95 + (akhir.jejari - 95) * t;
    const p = { x: x + Math.sin(a) * r, y: 62 + (akhir.tinggi - 62) * t, z: z + Math.cos(a) * r };
    expect(containing(p, kotak), `t=${t}`).toEqual([]);
  }
});

it.each([
  ["Mula Misi", true, TEMPAT_PENTAS.pos],
  ["Teruskan di gudang", false, TEMPAT_PENTAS.pos],
  ["Teruskan di tempat lain", false, { x: -55, z: 27 }],
])("%s: satu gerakan sahaja, dan lensa tiba bersama kamera", (_, baharu, { x, z }) => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const kamera = new PerspectiveCamera(60, 2.1);
  usePentas.setState({ aktif: true, sudut: "menu" });
  kameraPentas(kamera, 0, 0.03);
  if (baharu) lupakanAsal();
  usePentas.setState({ aktif: false });
  kameraPentas(kamera, 0, 0.03);
  const kurier = { x, y: 1, z };
  const lihat = new Vector3(x, 1.3, z);
  const jejak: { jarak: number; fov: number }[] = [];
  for (let i = 0; i < 200; i++) {
    kamera.position.set(x, 2.3, z - 4.7);
    campurPentas(kamera, kurier, lihat, 1 / 30, 60);
    jejak.push({ jarak: Math.hypot(kamera.position.x - x, kamera.position.z - z), fov: kamera.fov });
  }
  const tiba = jejak.findIndex((j) => Math.abs(j.jarak - 4.7) < 0.02);
  expect(tiba).toBeGreaterThan(0);
  for (const j of jejak.slice(tiba)) expect(Math.abs(j.fov - 60), "zum selepas tiba").toBeLessThan(0.3);
  for (let i = 1; i < jejak.length; i++)
    expect(jejak[i].jarak, `bingkai ${i} menjauh semula`).toBeLessThanOrEqual(jejak[i - 1].jarak + 0.05);
  vi.unstubAllGlobals();
});
