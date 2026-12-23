import { describe, expect, it } from "vitest";
import { type Aabb, cameraObstacles, clampCamera, containing, occluders, vehicleCamera } from "./camera-collision";
import { destinationHouses } from "./kenney-building-model";

const eye = { x: 0, y: 1, z: 0 };
const cam = { x: 0, y: 3, z: -8 };
const box = (minZ: number, maxZ: number): Aabb => ({ minX: -1, maxX: 1, minY: 0, maxY: 4, minZ, maxZ });

describe("occluders", () => {
  it("memulangkan indeks semua kotak pada segmen, bukan yang di belakang kamera atau mata", () => {
    expect(occluders(eye, cam, [box(-11, -9), box(-7, -6), box(1, 3), box(-4, -3)])).toEqual([1, 3]);
  });

  it("mengira kotak yang mengandungi kamera atau mata", () => {
    expect(occluders(eye, cam, [box(-9, -7), box(-1, 1)])).toEqual([0, 1]);
  });

  it("menolak kotak di sisi atau di bawah segmen", () => {
    expect(
      occluders(eye, cam, [
        { ...box(-5, -4), minX: 2, maxX: 3 },
        { ...box(-5, -4), maxY: 1 },
      ]),
    ).toEqual([]);
  });

  it("tidak melutsinarkan apa-apa untuk segmen panjang sifar", () => {
    expect(occluders(eye, eye, [box(-1, 1)])).toEqual([]);
  });

  it("mengesan rumah Mak Minah di antara sasaran dan kamera pada jarak penuh", () => {
    const door = { x: 60, y: 1, z: 29 };
    const desired = { x: 60, y: 3, z: 21 };
    const obstacles = cameraObstacles();
    const { x, z, w, h, d } = destinationHouses()[0];
    expect(x).toBe(door.x);
    const house = obstacles.findIndex((b) => b.minX === x - w / 2 && b.minZ === z - d / 2);
    expect(house).toBeGreaterThanOrEqual(0);
    expect(obstacles[house]).toEqual({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: 0,
      maxY: h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
    expect(occluders(door, desired, obstacles)).toEqual([house]);
    expect(clampCamera(door, desired, obstacles).z).toBeGreaterThan(z + d / 2);
  });
});

describe("containing — kamera di dalam bangunan", () => {
  const b = { minX: 0, minY: 0, minZ: 0, maxX: 4, maxY: 3, maxZ: 4 };
  it("memulangkan kotak yang mengandungi titik sahaja", () => {
    expect(containing({ x: 2, y: 1, z: 2 }, [b, { ...b, minX: 10, maxX: 12 }])).toEqual([0]);
    expect(containing({ x: 2, y: 5, z: 2 }, [b])).toEqual([]);
  });
});

it("kamera pejalan kaki mengelilingi van sendiri pada sebarang arah", () => {
  const size = { w: 1.9, h: 1.95, d: 4.8 };
  for (const heading of [0, 0.7, Math.PI / 2, Math.PI]) {
    const at = { x: 5, z: -3, heading };
    const kanan = { x: Math.cos(heading), z: -Math.sin(heading) };
    const eye = { x: at.x + kanan.x * 1.6, y: 1, z: at.z + kanan.z * 1.6 };
    const desired = { x: eye.x - kanan.x * 4.7, y: 2.1, z: eye.z - kanan.z * 4.7 };
    const cam = vehicleCamera(eye, desired, at, size);
    const dx = cam.x - at.x;
    const dz = cam.z - at.z;
    const sisi = Math.abs(dx * Math.cos(heading) - dz * Math.sin(heading));
    const panjang = Math.abs(dx * Math.sin(heading) + dz * Math.cos(heading));
    expect(sisi > size.w / 2 || panjang > size.d / 2).toBe(true);
    expect(Math.hypot(cam.x - eye.x, cam.z - eye.z)).toBeCloseTo(4.7, 5);
    const jauh = { x: eye.x + kanan.x * 4.7, y: 2.1, z: eye.z + kanan.z * 4.7 };
    expect(vehicleCamera(eye, jauh, at, size)).toBe(jauh);
  }
});
