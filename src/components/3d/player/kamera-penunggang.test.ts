import { useGameStateStore } from "@/store/gamestate";
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { afterEach, beforeEach, expect, it } from "vitest";
import { cameraOrbit, resetCameraOrbit } from "../camera-orbit";
import { rideFit } from "../ride-fit";
import { kameraPenunggang, penunggang, tukarPandangan, tundukMaks, usePandanganPenunggang } from "./kamera-penunggang";
import { playerMutable } from "./state";

const adegan = (z = -0.1) => {
  const scene = new Scene();
  const motor = new Group();
  motor.name = "motor";
  motor.position.set(10, 0, 5);
  const rider = new Group();
  rider.name = "rider";
  const kepala = new Bone();
  kepala.name = "Bip01_Head";
  kepala.position.set(0, 1.6, z);
  scene.add(motor.add(rider.add(kepala)));
  scene.updateMatrixWorld(true);
  return scene;
};

beforeEach(() => {
  playerMutable.onFoot = false;
  playerMutable.transition = null;
  playerMutable.motor.heading = 0;
  usePandanganPenunggang.setState({ pilih: true });
});
afterEach(() => {
  playerMutable.onFoot = true;
  kameraPenunggang(new PerspectiveCamera(), new Scene(), 0, 0.016);
  usePandanganPenunggang.setState({ pilih: false });
  resetCameraOrbit();
  localStorage.clear();
});

it("kamera berada di hadapan muka penunggang dan memandang ke hadapan kenderaan", () => {
  const kamera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
  expect(kameraPenunggang(kamera, adegan(), 0, 0.016)).toBe(true);
  // Di hadapan leher (z 4.9) dan di belakang hendal (z 5.36).
  expect(kamera.position.z).toBeGreaterThan(4.95);
  expect(kamera.position.z).toBeLessThan(5.3);
  // Di atas hendal basikal (1.02 m), tetapi di bawah ubun-ubun.
  expect(kamera.position.y).toBeGreaterThan(1.2);
  expect(kamera.position.y).toBeLessThan(1.7);
  const arah = kamera.getWorldDirection(new Vector3());
  expect(arah.z).toBeGreaterThan(0.8);
  expect(arah.y).toBeLessThan(0);
});

it("menoleh dihadkan kepada 100 darjah", () => {
  cameraOrbit.yaw = 3;
  kameraPenunggang(new PerspectiveCamera(), adegan(), 0, 0.016);
  expect(cameraOrbit.yaw).toBeCloseTo((100 * Math.PI) / 180);
});

it("turun dari kenderaan memulangkan kanta asal", () => {
  const kamera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
  const scene = adegan();
  kameraPenunggang(kamera, scene, 0, 0.016);
  expect(kamera.near).not.toBe(0.1);
  playerMutable.onFoot = true;
  expect(kameraPenunggang(kamera, scene, 0, 0.016)).toBe(false);
  expect(kamera.near).toBe(0.1);
  expect(penunggang.aktif).toBe(false);
});

it("kepala penunggang tidak dilukis dalam pandangan ini dan dipulangkan selepasnya", () => {
  const scene = adegan();
  const kepala = scene.getObjectByName("Bip01_Head") as Bone;
  const dada = new Bone();
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(new Array(18).fill(0), 3));
  g.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(
      [0, 1].flatMap((t) => [0, 1, 2].flatMap(() => [t, 0, 0, 0])),
      4,
    ),
  );
  g.setAttribute("skinWeight", new Float32BufferAttribute(new Array(6).fill([1, 0, 0, 0]).flat(), 4));
  const bahan = new MeshStandardMaterial();
  const kulit = new SkinnedMesh(g, bahan);
  kulit.bind(new Skeleton([dada, kepala]));
  scene.getObjectByName("rider")?.add(kulit);

  const kamera = new PerspectiveCamera();
  kameraPenunggang(kamera, scene, 0, 0.016);
  const [badan, muka] = kulit.material as unknown as MeshStandardMaterial[];
  expect(badan).toBe(bahan);
  expect(muka.colorWrite).toBe(false);
  expect(kulit.geometry.groups).toEqual([
    { start: 0, count: 3, materialIndex: 0 },
    { start: 3, count: 3, materialIndex: 1 },
  ]);
  playerMutable.onFoot = true;
  kameraPenunggang(kamera, scene, 0, 0.016);
  expect(kulit.material).toBe(bahan);
  expect(kulit.geometry).toBe(g);
});

it("pilihan pandangan diingat oleh peranti", () => {
  tukarPandangan();
  expect(localStorage.getItem("mks.pandangan.v1")).toBe("susulan");
  tukarPandangan();
  expect(localStorage.getItem("mks.pandangan.v1")).toBe("penunggang");
});

it.each([-0.1, 0.05])("hendal basikal kekal dalam gambar bersama jalan di hadapan (kepala z = %s)", (z) => {
  const asal = rideFit.current;
  rideFit.current = { grip: { x: 0.27, y: 1.078, z: 0.23 } } as typeof asal;
  const kamera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
  kameraPenunggang(kamera, adegan(z), 0, 0.016);
  rideFit.current = asal;
  kamera.updateMatrixWorld(true);
  const hendal = new Vector3(10, 1.078, 5.23).project(kamera);
  expect(hendal.y).toBeGreaterThan(-0.97);
  expect(hendal.y).toBeLessThan(-0.4);
  const jalan = new Vector3(10, 0, 45).project(kamera);
  expect(jalan.y).toBeGreaterThan(0);
  expect(jalan.y).toBeLessThan(0.95);
});

it("ufuk pada telefon melintang berada di bawah papan arah", () => {
  const ufuk = (nisbah: number, fov: number) =>
    Math.tan(tundukMaks(nisbah, fov)) / Math.tan(((fov / 2) * Math.PI) / 180);
  // Papan arah dan notis menutup kira-kira 15% teratas skrin telefon (0.7 di atas tengah).
  expect(ufuk(863 / 360, 59.7)).toBeLessThan(0.55);
  expect(ufuk(823 / 309, 54)).toBeLessThan(0.55);
  expect((tundukMaks(16 / 9, 75.5) * 180) / Math.PI).toBeCloseTo(26, 0);
});

it("meter kabin van kekal dalam gambar walaupun tempat duduknya tinggi", () => {
  const asal = rideFit.current;
  const aktif = useGameStateStore.getState().activeVehicleId;
  useGameStateStore.setState({ activeVehicleId: "van-kargo" });
  rideFit.current = { cabin: { wheelY: 1.2, wheelZ: 1.24 } } as typeof asal;
  const kamera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
  kameraPenunggang(kamera, adegan(0.72), 0, 0.016);
  rideFit.current = asal;
  useGameStateStore.setState({ activeVehicleId: aktif });
  kamera.updateMatrixWorld(true);
  const bawahMeter = new Vector3(10, 1.19, 6.33).project(kamera);
  expect(bawahMeter.y).toBeGreaterThan(-1);
});

it("kamera melihat ke dalam selekoh, dan kekal kaku apabila pergerakan dikurangkan", () => {
  const toleh = (kurang: boolean) => {
    const asal = useGameStateStore.getState().settings;
    useGameStateStore.setState({ settings: { ...asal, reducedMotion: kurang } });
    playerMutable.motor.heading = 0;
    const kamera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
    const scene = adegan();
    for (let i = 0; i < 60; i++) {
      kameraPenunggang(kamera, scene, 10, 1 / 60);
      playerMutable.motor.heading += 0.8 / 60;
    }
    const arah = kamera.getWorldDirection(new Vector3());
    useGameStateStore.setState({ settings: asal });
    playerMutable.onFoot = true;
    kameraPenunggang(kamera, scene, 0, 0.016);
    playerMutable.onFoot = false;
    // Sudut kamera berbanding haluan kenderaan pada bingkai terakhir.
    return Math.atan2(arah.x, arah.z) - (0.8 * 59) / 60;
  };
  expect(toleh(false)).toBeGreaterThan(0.06);
  expect(Math.abs(toleh(true))).toBeLessThan(0.01);
});
