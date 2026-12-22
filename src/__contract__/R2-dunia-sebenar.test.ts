/**
 * Kontrak Pelan R2: rupa baharu berkongsi dunia yang sama, hanya dibuka dengan `?rupa=baharu`, model lewat
 * tetap membuang bayang, dan kamera berpusing hanya apabila kanvas diseret.
 * Ditulis oleh perancang.
 */
import {
  ZOOM_RANGE,
  bindCameraOrbit,
  cameraOrbit,
  orbitCamera,
  resetCameraOrbit,
  stepCameraOrbit,
} from "@/components/3d/camera-orbit";
import { pilihRupa } from "@/components/3d/rupa";
import { markShadows } from "@/components/3d/shadow-marks";
import { BoxGeometry, Group, Mesh, PlaneGeometry } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const sumber = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

describe("pemilihan rupa", () => {
  it("hanya ?rupa=baharu membuka rupa baharu", () => {
    expect(pilihRupa("?rupa=baharu")).toBe("baharu");
    for (const s of ["", "?touch=1", "?rupa", "?rupa=tinggi", "?watak=mini"]) expect(pilihRupa(s)).toBe("asas");
  });

  it("susun atur, pelanggaran, alamat, ekonomi dan simpanan tidak bergantung pada rupa", () => {
    const dikongsi = Object.entries(sumber).filter(([fail]) =>
      /\/(lib|store|save|world|vehicles|online|delivery|economy)\/|city-blocks|city-layout|road-tiles|neighbourhood|edge-placements|colliders|world-collision|kenney-building/.test(
        fail,
      ),
    );
    expect(dikongsi.length).toBeGreaterThan(20);
    for (const [fail, teks] of dikongsi) expect(teks, fail).not.toMatch(/RUPA_BAHARU|pilihRupa|\/realistik\//);
  });

  it("modul rupa baharu hanya diimport secara malas dari luar foldernya", () => {
    for (const [fail, teks] of Object.entries(sumber)) {
      if (/\/realistik\/|\.test\./.test(fail)) continue;
      expect(teks, fail).not.toMatch(/^import (?!type).*from "[^"]*\/realistik\//m);
    }
  });
});

describe("bayang model yang lewat dimuat", () => {
  it("menanda mesh baharu pada pusingan berikutnya tanpa mengubah yang sudah ditanda", () => {
    const akar = new Group();
    const awal = new Mesh(new BoxGeometry());
    akar.add(awal);
    const dilihat = new WeakSet<Mesh>();
    markShadows(akar, true, dilihat);
    expect(awal.castShadow).toBe(true);
    awal.castShadow = false;

    const lewat = new Mesh(new BoxGeometry());
    const satah = new Mesh(new PlaneGeometry());
    const npc = new Group();
    npc.userData.noCastShadow = true;
    const kereta = new Mesh(new BoxGeometry());
    npc.add(kereta);
    akar.add(lewat, satah, npc);
    expect(markShadows(akar, true, dilihat)).toBe(3);
    expect([lewat.castShadow, satah.castShadow, kereta.castShadow, awal.castShadow]).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(satah.receiveShadow).toBe(true);
    expect(markShadows(akar, true, dilihat)).toBe(0);
  });
});

describe("kamera berpusing", () => {
  let kanvas: HTMLCanvasElement;
  let butang: HTMLButtonElement;
  let lepas: () => void;
  const tunding = (sasaran: EventTarget, jenis: string, x: number, y: number, pointerId = 1) =>
    sasaran.dispatchEvent(
      Object.assign(new MouseEvent(jenis, { clientX: x, clientY: y, bubbles: true }), {
        pointerId,
        pointerType: "touch",
      }),
    );

  beforeEach(() => {
    resetCameraOrbit();
    kanvas = document.body.appendChild(document.createElement("canvas"));
    butang = document.body.appendChild(document.createElement("button"));
    lepas = bindCameraOrbit(kanvas);
  });
  afterEach(() => {
    lepas();
    kanvas.remove();
    butang.remove();
  });

  it("seretan pada butang, joystick atau panel tidak memusingkan kamera", () => {
    tunding(butang, "pointerdown", 10, 10);
    tunding(butang, "pointermove", 200, 60);
    tunding(butang, "pointerup", 200, 60);
    expect(cameraOrbit.turn).toBe(0);
    expect(cameraOrbit.pitch).toBe(0);
  });

  it("klik tanpa seretan tidak memusingkan kamera", () => {
    tunding(kanvas, "pointerdown", 10, 10);
    tunding(kanvas, "pointermove", 12, 11);
    tunding(kanvas, "pointerup", 12, 11);
    expect(stepCameraOrbit(0.016, "kaki")).toBe(0);
  });

  it("berjalan kaki: seretan menjadi pusingan arah pandangan", () => {
    tunding(kanvas, "pointerdown", 10, 10);
    tunding(kanvas, "pointermove", 110, 10);
    expect(stepCameraOrbit(0.016, "kaki")).toBeLessThan(-0.3);
    expect(stepCameraOrbit(0.016, "kaki")).toBe(0);
  });

  it("memandu: kamera kekal 1.4 s selepas seretan, kemudian kembali ke belakang kenderaan", () => {
    tunding(kanvas, "pointerdown", 10, 10);
    tunding(kanvas, "pointermove", 210, 10);
    stepCameraOrbit(0.05, "pandu", 8);
    const mula = cameraOrbit.yaw;
    expect(Math.abs(mula)).toBeGreaterThan(0.8);
    for (let t = 0; t < 1.3; t += 0.05) stepCameraOrbit(0.05, "pandu", 8);
    expect(cameraOrbit.yaw).toBeCloseTo(mula);
    for (let t = 0; t < 4; t += 0.05) stepCameraOrbit(0.05, "pandu", 8);
    expect(Math.abs(cameraOrbit.yaw)).toBeLessThan(0.02);
  });

  it("semasa serah terima atau naik turun, seretan diabaikan", () => {
    tunding(kanvas, "pointerdown", 10, 10);
    tunding(kanvas, "pointermove", 210, 10);
    expect(stepCameraOrbit(0.016, "kunci")).toBe(0);
    expect(cameraOrbit.yaw).toBe(0);
  });

  it("zum kekal dalam julat dan kamera tidak masuk ke dalam tanah", () => {
    for (let i = 0; i < 60; i++) kanvas.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, cancelable: true }));
    expect(cameraOrbit.zoom).toBe(ZOOM_RANGE[1]);
    const mata = { x: 0, y: 1, z: 0 };
    const biasa = orbitCamera(mata, { x: 0, y: 2.3, z: -4.7 }, { yaw: 0, pitch: 0, zoom: 1 });
    expect(biasa).toEqual({ x: 0, y: 2.3, z: -4.7 });
    const rendah = orbitCamera(mata, { x: 0, y: 2.3, z: -4.7 }, { yaw: 1, pitch: -0.42, zoom: 1.8 });
    expect(rendah.y).toBeGreaterThanOrEqual(0.45);
  });
});
