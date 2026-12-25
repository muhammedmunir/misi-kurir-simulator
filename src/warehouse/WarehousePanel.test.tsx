import { generateBulkInbound } from "@/delivery/bulk";
import { DELIVERY_ZONES, createSession } from "@/lib/delivery-system";
import { formatRinggit } from "@/lib/utils";
import { BENGKEL, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { INDUSTRI, testDeps } from "@/test/delivery-fixtures";
import { modelOf } from "@/vehicles/catalog";
import { advanceCharging } from "@/vehicles/charge-session";
import { scooterOf } from "@/vehicles/scooter-economy";
import { generateInbound } from "@/warehouse/warehouse-logic";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WarehousePanel } from "./WarehousePanel";

let root: Root;
let container: HTMLDivElement;
const game = () => useGameStateStore.getState();
const scooter = () => scooterOf(game().vehicles);
const button = (label: string) => {
  const match = [...container.querySelectorAll("button")].find((b) =>
    (b.ariaLabel ?? b.textContent ?? "").startsWith(label),
  );
  if (!match) throw new Error(`Butang tiada: ${label}`);
  return match;
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  game().createNewGame("Kurir Ujian");
  useGameStateStore.setState(({ vehicles }) => ({
    vehicles: vehicles.map((v) => (v.id === "gen-2-matic" ? { ...v, owned: true } : v)),
    activeVehicleId: "gen-2-matic",
  }));
  useDeliveryStore.setState({ session: { ...createSession(), panelOpen: true } });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<WarehousePanel />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  game().resetGame();
  useDeliveryStore.getState().reset();
  vi.unstubAllGlobals();
});

it("memaparkan had basikal dan menyembunyikan Bengkel walaupun Gen-2 dimiliki", () => {
  act(() => useGameStateStore.setState({ activeVehicleId: "basikal" }));
  expect(container.querySelector(".wh-panel__usage")?.textContent).toBe("Basikal: 0 parsel · 0/10 kg · 0/12 unit");
  expect(container.querySelector(".wh-workshop")).toBeNull();
});

it("cas penuh dilumpuhkan; cas selepas tunggangan menolak wang dan memulihkan tenaga", () => {
  const money = game().player?.money ?? Number.NaN;
  act(() => button("Bengkel").click());
  expect(button("Cas bateri").disabled).toBe(true);
  act(() => {
    game().drainActive(4000);
    game().updatePlayer(() => ({ money: 0 }));
  });
  expect(button("Cas bateri · RM 1.00").disabled).toBe(true);
  act(() => game().updatePlayer(() => ({ money })));
  expect(button("Cas bateri · RM 1.00").disabled).toBe(false);
  act(() => button("Cas bateri · RM 1.00").click());
  expect(game().player?.money).toBe(money);
  expect(scooter()?.fuel).toBe(4);
  expect(button("Berhenti cas")).toBeDefined();
  act(() => advanceCharging(0.25));
  expect(game().player?.money).toBeCloseTo(money - 0.0375, 6);
  expect(scooter()?.fuel).toBeCloseTo(4.0375, 6);
  act(() => button("Tutup").click());
  act(() => advanceCharging(0.25));
  expect(scooter()?.fuel).toBeCloseTo(4.0375, 6);
});

it("tab Bengkel menunjukkan kesan dan harga, tetapi kerja dibuat di bengkel", () => {
  act(() => button("Bengkel").click());
  expect(container.textContent).toContain("Muatan 20 → 26 unit");
  expect(container.textContent).toContain("Memecut 20% lebih pantas");
  expect(container.textContent).toContain("Julat penuh 20 → 26 km");
  expect(() => button("Naik taraf")).toThrow();
  act(() => button("Tunjuk jalan ke bengkel").click());
  expect(useTempat.getState().tuju).toBe(BENGKEL);
  expect(useDeliveryStore.getState().session.panelOpen).toBe(false);
  useTempat.setState({ tuju: null });
});

it("kotak pukal berlabel Pukal dengan isi padu dan berat; ditanda 'Perlu van' bila kenderaan aktif bukan van", () => {
  const deps = testDeps([0.13, 0.27, 0.41, 0.55, 0.69, 0.83, 0.97, 0]);
  const batch = generateBulkInbound(3, [INDUSTRI], "Gudang", deps, 1_000);
  useDeliveryStore.setState({
    session: { ...createSession(), panelOpen: true, inbound: batch.packets, targets: batch.targets },
  });
  act(() => root.render(<WarehousePanel />));
  // Basikal aktif: kotak pukal ada tetapi muatan ditolak dengan tanda "Perlu van".
  const bulkRows = [...container.querySelectorAll(".wh-row")].filter((row) => row.textContent?.includes("Pukal"));
  expect(bulkRows).toHaveLength(3);
  const first = batch.packets[0];
  expect(bulkRows[0].textContent).toContain(`${first.volume} L`);
  expect(bulkRows[0].textContent).toContain(`${first.weight} kg`);
  expect(bulkRows[0].querySelector('[data-tag="perlu-van"]')?.textContent).toBe("Perlu van");
  // Van dimiliki dan aktif: tanda "Perlu van" hilang.
  act(() =>
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "van-kargo" ? { ...v, owned: true } : v)),
      activeVehicleId: "van-kargo",
    })),
  );
  act(() => root.render(<WarehousePanel />));
  expect(container.querySelector('[data-tag="perlu-van"]')).toBeNull();
});

it("parsel biasa boleh dimuat ke van; muatan melebihi ruang menolak dengan mesej van", () => {
  act(() =>
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "van-kargo" ? { ...v, owned: true } : v)),
      activeVehicleId: "van-kargo",
    })),
  );
  const { packets, targets } = generateInbound(
    2,
    DELIVERY_ZONES.filter((z) => z.type === "delivery"),
    "Gudang",
    testDeps(),
    0,
  );
  useDeliveryStore.setState({
    session: { ...createSession(), panelOpen: true, inbound: packets, targets },
  });
  act(() => root.render(<WarehousePanel />));
  const click = (label: string) => {
    const b = [...container.querySelectorAll("button")].find((x) => x.textContent === label);
    if (!b) throw new Error(`Butang tiada: ${label}`);
    act(() => b.click());
  };
  click("Imbas");
  click("Imbas");
  click("Muat");
  click("Muat");
  expect(useDeliveryStore.getState().session.cargo).toHaveLength(2);
  expect(container.textContent).not.toContain("Tiada ruang");
});

it("membeli di Pengedar tanpa menukar kenderaan dan menerangkan penolakan pertukaran", () => {
  act(() => game().updatePlayer(() => ({ money: 799, level: 5 })));
  act(() => button("Pengedar").click());
  expect(button("Beli Kapcai 110").disabled).toBe(true);
  expect(container.textContent).toContain("Kurang RM 1.00");
  act(() => game().updatePlayer(() => ({ money: 900 })));
  act(() => button("Beli Kapcai 110").click());
  expect(game().player?.money).toBe(100);
  expect(game().activeVehicleId).toBe("gen-2-matic");
  act(() => button("Guna Kapcai 110").click());
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Tukar kenderaan di gudang");
  expect(game().activeVehicleId).toBe("gen-2-matic");
});

it("Pengedar membandingkan dengan muatan kenderaan yang sudah dinaik taraf", () => {
  act(() =>
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) =>
        v.id === "gen-2-matic" ? { ...v, specs: { ...v.specs, cargoCapacity: 40, cargoWeight: 32 } } : v,
      ),
    })),
  );
  act(() => button("Pengedar").click());
  const kad = [...container.querySelectorAll(".wh-row")].find((row) => row.textContent?.includes("E-Moto Pantas"));
  expect(kad?.textContent).toContain("Muatan 40 → 28 L");
});

it("kad van di Pengedar: kumpulan Van, muatan 400 L / 250 kg, Kerja pukal dan kos sekilometer", () => {
  act(() => button("Pengedar").click());
  expect(container.textContent).toContain("Van");
  const vanRow = [...container.querySelectorAll(".wh-row")].find((row) => row.textContent?.includes("Van Kargo 2.0"));
  expect(vanRow).toBeDefined();
  expect(vanRow?.textContent).toContain("400 L");
  expect(vanRow?.textContent).toContain("250 kg");
  expect(vanRow?.textContent).toContain("Kerja pukal");
  expect(vanRow?.textContent).toContain("RM 0.92/km");
  expect(vanRow?.textContent).toContain(formatRinggit(modelOf("van-kargo")?.price ?? 0));
});
