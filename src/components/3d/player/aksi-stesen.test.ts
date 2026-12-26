import { useGameStateStore } from "@/store/gamestate";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { useIsian } from "@/vehicles/isian";
import { afterEach, describe, expect, it } from "vitest";
import { PUNCA, aksi, stepAksiStesen } from "./aksi-stesen";
import { playerMutable as s } from "./state";
import { restoreWorld } from "./world-state";

const DT = 1 / 30;
const awal = useGameStateStore.getState().vehicles;

/** Kenderaan di sebelah punca stesen, dan kurier berdiri di antaranya. */
function sedia(id: string, stesen: { position: { x: number; z: number } }, heading: number, sisi: 0 | 1) {
  const tempat = PUNCA.find((p) => p.x === stesen.position.x && p.z === stesen.position.z);
  if (!tempat) throw new Error("tiada punca");
  const p = tempat.punca[sisi];
  const luar = p.luar;
  useGameStateStore.setState({
    activeVehicleId: id,
    vehicles: awal.map((v) => (v.id === id ? { ...v, owned: true, fuel: 1 } : v)),
  });
  Object.assign(s.motor, { x: p.pos.x + luar.x * 2.6, z: p.pos.z + luar.z * 2.6, heading });
  s.onFoot = true;
  s.pos.set(p.pos.x + luar.x * 0.8, 0, p.pos.z + luar.z * 0.8);
}

const isi = (id: string, nilai: number) =>
  useGameStateStore.setState((g) => ({
    vehicles: g.vehicles.map((v) => (v.id === id ? { ...v, fuel: v.fuel + nilai } : v)),
  }));

/** Jalankan sehingga alat dipulangkan; pulangkan masa dan alat yang pernah dipegang. */
function jalankan(had: number, setiap?: (t: number) => void, dt = DT) {
  const alat = new Set<string>();
  for (let t = 0; t < had; t += dt) {
    stepAksiStesen(dt, 0);
    if (aksi.alat) alat.add(aksi.alat.jenis);
    expect(Number.isFinite(aksi.pos.x + aksi.pos.z + aksi.arah)).toBe(true);
    setiap?.(t);
    if (!aksi.punca) return { t, alat };
  }
  throw new Error(`aksi tidak tamat dalam ${had} s`);
}

afterEach(() => {
  useFuelStation.setState({ station: null });
  useCharging.setState({ station: null, charging: false });
  stepAksiStesen(DT, 0);
  useIsian.setState({ belum: 0, menyambung: false });
  useGameStateStore.setState({ vehicles: awal });
});

describe("aksi stesen", () => {
  it.each(["kapcai-110", "motor-150", "sport-250", "hatchback-13", "van-kargo", "lori-kargo"])(
    "%s: muncung diambil, tangki diisi dan muncung dipulangkan",
    (id) => {
      for (const heading of [0, Math.PI])
        for (const sisi of [0, 1] as const) {
          const stesen = FUEL_STATIONS[0];
          sedia(id, stesen, heading, sisi);
          useFuelStation.setState({ station: stesen });
          stepAksiStesen(DT, 0);
          expect(aksi.hidup).toBe(false);
          isi(id, 3);
          stepAksiStesen(DT, 0);
          expect(aksi.hidup).toBe(true);
          expect(useIsian.getState().belum).toBeCloseTo(3);
          const { t, alat } = jalankan(30);
          expect([...alat]).toEqual(["muncung"]);
          expect(t).toBeGreaterThan(3);
          expect(useIsian.getState().belum).toBe(0);
          useFuelStation.setState({ station: null });
          stepAksiStesen(DT, 0);
          expect(aksi.hidup).toBe(false);
        }
    },
  );

  it.each([20, 60, 144, 240])("tangki kecil: meter naik sehingga penuh pada %i bingkai sesaat", (fps) => {
    for (const nilai of [1, 6]) {
      sedia("kapcai-110", FUEL_STATIONS[0], 0, 0);
      useFuelStation.setState({ station: FUEL_STATIONS[0] });
      stepAksiStesen(1 / fps, 0);
      isi("kapcai-110", nilai);
      jalankan(20, undefined, 1 / fps);
      expect(useIsian.getState().belum).toBe(0);
      useFuelStation.setState({ station: null });
      stepAksiStesen(1 / fps, 0);
    }
  });

  it("palam kekal pada kenderaan selagi mengecas, kemudian dipulangkan", () => {
    const stesen = CHARGE_STATIONS.find((c) => c.kind === "cas");
    if (!stesen) throw new Error("tiada stesen cas");
    sedia("e-moto-pantas", stesen, 0, 0);
    useCharging.setState({ station: stesen, charging: true });
    let menyambung = false;
    const { t, alat } = jalankan(60, (masa) => {
      menyambung ||= useIsian.getState().menyambung;
      if (masa > 25) useCharging.setState({ charging: false });
    });
    expect(menyambung).toBe(true);
    expect(useIsian.getState().menyambung).toBe(false);
    expect([...alat]).toEqual(["palam"]);
    expect(t).toBeGreaterThan(25);
  });

  it("bateri lama ke kabinet, bateri penuh ke kenderaan", () => {
    const stesen = CHARGE_STATIONS.find((c) => c.kind === "tukar");
    if (!stesen) throw new Error("tiada stesen tukar");
    sedia("e-moto-pantas", stesen, 0, 0);
    useCharging.setState({ station: stesen });
    stepAksiStesen(DT, 0);
    isi("e-moto-pantas", 2);
    stepAksiStesen(DT, 0);
    const { alat } = jalankan(45);
    expect([...alat]).toEqual(["bateri"]);
    expect(useIsian.getState().belum).toBe(0);
  });

  it("dunia dipulihkan di tengah aksi: kurier tidak ditarik balik ke pam", () => {
    sedia("kapcai-110", FUEL_STATIONS[0], 0, 0);
    useFuelStation.setState({ station: FUEL_STATIONS[0] });
    stepAksiStesen(DT, 0);
    isi("kapcai-110", 2);
    for (let i = 0; i < 60; i++) stepAksiStesen(DT, 0);
    expect(aksi.hidup).toBe(true);
    restoreWorld({ pos: { x: 19, z: 10 }, onFoot: true, motor: { x: 21, z: 10, heading: 0 } });
    expect(stepAksiStesen(DT, 0)).toBe(false);
    expect(aksi.hidup).toBe(false);
    expect(s.pos).toMatchObject({ x: 19, z: 10 });
  });

  it("panel ditutup di tengah aksi: kurier kekal di tempat ia kelihatan dan meter penuh", () => {
    sedia("kapcai-110", FUEL_STATIONS[0], 0, 0);
    useFuelStation.setState({ station: FUEL_STATIONS[0] });
    stepAksiStesen(DT, 0);
    isi("kapcai-110", 2);
    for (let i = 0; i < 60; i++) stepAksiStesen(DT, 0);
    const { x, z } = aksi.pos;
    useFuelStation.setState({ station: null });
    expect(stepAksiStesen(DT, 0)).toBe(false);
    expect(Math.hypot(s.pos.x - x, s.pos.z - z)).toBeLessThan(0.6);
    expect(aksi.alat).toBeNull();
    expect(useIsian.getState().belum).toBe(0);
  });
});
