import { useGameStateStore } from "@/store/gamestate";
import { afterEach, expect, it, vi } from "vitest";
import {
  batalTunda,
  jalurTunda,
  langkahTunda,
  tamatTunda,
  tempatDiangkut,
  tempatLori,
  tunda,
  tunjukTunda,
  useTunda,
} from "./tunda";

const BENGKEL = { x: 60, z: -11 };
const TEKS = { tajuk: "Raju menunda Kapcai 110", anak: "" };

afterEach(() => {
  batalTunda();
  tunda.pentas = false;
  vi.useRealTimers();
});

it("lori bertolak di lorong kiri jalan yang lurus menuju ke bengkel", () => {
  const j = jalurTunda({ x: 3, z: 90 }, BENGKEL);
  tunda.t = 4.2;
  const ke = tempatLori(j);
  expect(Math.hypot(ke.x - j.x, ke.z - j.z)).toBeGreaterThan(20);
  expect(Math.hypot(ke.x - j.x, ke.z - j.z)).toBeLessThan(30);
  // Kiri bagi arah hadapan (x, z) ialah (z, −x).
  const garis = Math.round(Math.abs(Math.cos(j.heading)) > 0.5 ? j.x / 40 : j.z / 40) * 40;
  const luar =
    Math.abs(Math.cos(j.heading)) > 0.5 ? (j.x - garis) * Math.cos(j.heading) : -(j.z - garis) * Math.sin(j.heading);
  expect(luar).toBeCloseTo(2.8);
  // Sudah di sebelah bengkel: jalan di hadapannya dipakai.
  expect(jalurTunda({ x: 58, z: 2 }, BENGKEL).heading).toBeCloseTo(Math.PI / 2);
});

it("roda dua di atas katil, kereta di belakang palang", () => {
  expect(tempatDiangkut("motor").y).toBeGreaterThan(1);
  expect(tempatDiangkut("basikal").z).toBeGreaterThan(-3);
  expect(tempatDiangkut("kereta")).toMatchObject({ y: 0 });
  expect(tempatDiangkut("van").z).toBeLessThan(-5);
});

it("selesai sekali sahaja: selepas tempohnya, dilangkau, atau lori tidak sempat dimuat", () => {
  vi.useFakeTimers();
  tunda.pentas = true;
  const selesai = vi.fn();
  tunjukTunda({ x: 3, z: 90 }, BENGKEL, TEKS, selesai);
  langkahTunda(5);
  expect(selesai, "lori belum kelihatan").not.toHaveBeenCalled();
  tunda.sedia = true;
  for (let i = 0; i < 50; i++) langkahTunda(0.1);
  expect(selesai).toHaveBeenCalledTimes(1);
  expect(useTunda.getState().jalur).toBeNull();

  tunjukTunda({ x: 3, z: 90 }, BENGKEL, TEKS, selesai);
  tamatTunda();
  tamatTunda();
  expect(selesai).toHaveBeenCalledTimes(2);

  tunjukTunda({ x: 3, z: 90 }, BENGKEL, TEKS, selesai);
  vi.advanceTimersByTime(9000);
  expect(selesai).toHaveBeenCalledTimes(3);

  // Keluar ke menu: dunia dibuang, jadi tiada panel dibuka.
  tunjukTunda({ x: 3, z: 90 }, BENGKEL, TEKS, selesai);
  batalTunda();
  vi.advanceTimersByTime(9000);
  expect(selesai).toHaveBeenCalledTimes(3);
});

it("gerakan dikurangkan: tiada adegan", () => {
  tunda.pentas = true;
  const { settings } = useGameStateStore.getState();
  useGameStateStore.setState({ settings: { ...settings, reducedMotion: true } });
  const selesai = vi.fn();
  expect(tunjukTunda({ x: 3, z: 90 }, BENGKEL, TEKS, selesai)).toBe(false);
  useGameStateStore.setState({ settings });
  expect(selesai).not.toHaveBeenCalled();
  expect(useTunda.getState().jalur).toBeNull();
});
