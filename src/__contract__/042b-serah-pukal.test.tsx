/**
 * Pelan 042b — kemasan kerja pukal: panel serah terima kotak pukal. Ditulis oleh perancang.
 * C9 TIDAK boleh menyunting fail ini.
 *
 * Premis perniagaan sentiasa menerima kotak pukal (Pelan 042 D.3, mood "home"), jadi butang
 * "Penerima tiada" tidak bermakna dan tidak boleh dipaparkan untuk kotak pukal. Parsel biasa
 * tidak berubah.
 */
import { HandoverPanel } from "@/delivery/HandoverPanel";
import { generateBulkInbound } from "@/delivery/bulk";
import { takeFromMotor } from "@/delivery/carry";
import { createSession } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { DESK, INDUSTRI, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { modelOf } from "@/vehicles/catalog";
import { dispatch, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const store = useDeliveryStore.getState;
let root: Root;
let container: HTMLDivElement;
const labels = () => Array.from(container.querySelectorAll("button")).map((b) => b.textContent ?? "");

function must(o: { ok: true; session: DeliverySession } | { ok: false; error: string }): DeliverySession {
  if (!o.ok) throw new Error(o.error);
  return o.session;
}

/** Satu kotak pukal ke Pusat Industri Timur, sudah di tangan kurier (fungsi gudang sebenar). */
function bulkInHand(now = 1_000): DeliverySession {
  const van = modelOf("van-kargo");
  if (!van) throw new Error("van-kargo tiada dalam katalog");
  const deps = testDeps([0.5]);
  const batch = generateBulkInbound(1, [INDUSTRI], DESK.name, deps, now);
  let s: DeliverySession = { ...createSession(), inbound: batch.packets, targets: batch.targets };
  for (const p of batch.packets) s = must(scanPacket(s, p.id, now));
  for (const p of batch.packets) s = must(loadOntoVehicle(s, p.id, van.cargo, deps.createId, now));
  s = must(dispatch(s, now));
  return takeFromMotor(s, INDUSTRI.position, now + 100);
}

function openAt(session: DeliverySession, zone: typeof INDUSTRI, vehicle: "van" | "motor") {
  act(() => useDeliveryStore.setState({ deps: testDeps([0.5]), session: { ...session, nearbyZone: zone } }));
  act(() => {
    expect(store().interact(5_000, { onFoot: true, vehicle }).result?.action).toBe("open_handover");
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  store().reset();
  useGameStateStore.getState().createNewGame("Ujian");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<HandoverPanel />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useDeliveryStore.setState(useDeliveryStore.getInitialState());
  useGameStateStore.setState(useGameStateStore.getInitialState());
});

describe("serah terima kotak pukal", () => {
  it("kotak pukal: tiada butang 'Penerima tiada' / 'Pelanggan menolak'; bukti, serah dan batal kekal", () => {
    openAt(bulkInHand(), INDUSTRI, "van");
    const b = labels();
    expect(b).not.toContain("Penerima tiada");
    expect(b).not.toContain("Pelanggan menolak");
    expect(b).toContain("Ambil bukti");
    expect(b).toContain("Serahkan parsel");
    expect(b).toContain("Batal");
  });

  it("parsel biasa di kedai: butang 'Penerima tiada' kekal seperti sebelum 042b", () => {
    openAt(deliveringTo([SHOP]), SHOP, "motor");
    expect(labels()).toContain("Penerima tiada");
  });
});
